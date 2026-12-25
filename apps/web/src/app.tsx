import type { Counts, Me, Session } from "@sutna/core/types";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Route, Switch as Routes, useLocation } from "wouter";
import { useAsk } from "./lib/api.ts";
import { useLive } from "./lib/live.ts";
import { MeContext, useMe, watches } from "./lib/me.tsx";
import { useOpening } from "./lib/opening.ts";
import { memory, number, say } from "./lib/say.ts";
import { Refused } from "./lib/transport.ts";
import { Composer } from "./parts/composer.tsx";
import { DaySide } from "./parts/day.tsx";
import { MayKnow } from "./parts/person.tsx";
import { Home, Posts } from "./pages/home.tsx";
import { PostPage } from "./pages/post.tsx";
import { LivelyTags } from "./parts/tags.tsx";
import { Welcome } from "./pages/welcome.tsx";
import { Avatar } from "./ui/avatar.tsx";
import { Bones, Empty, Spin, Trouble } from "./ui/bits.tsx";
import { Icon, type IconName } from "./ui/icon.tsx";
import { Mark } from "./ui/mark.tsx";
import { Toasts } from "./ui/toast.tsx";
import { Top } from "./ui/top.tsx";

// The home page comes at once. The others come when they are first wanted, or a moment after the
// home page has been drawn.
const pages = {
  rooms: () => import("./pages/rooms.tsx"),
  room: () => import("./pages/room.tsx"),
  campus: () => import("./pages/campus.tsx"),
  event: () => import("./pages/event.tsx"),
  memories: () => import("./pages/memories.tsx"),
  messages: () => import("./pages/messages.tsx"),
  notices: () => import("./pages/notices.tsx"),
  search: () => import("./pages/search.tsx"),
  person: () => import("./pages/person.tsx"),
  edit: () => import("./pages/edit.tsx"),
  settings: () => import("./pages/settings.tsx"),
  card: () => import("./pages/card.tsx"),
  desk: () => import("./pages/desk.tsx"),
  about: () => import("./pages/about.tsx"),
  settle: () => import("./pages/settle.tsx"),
};
const Rooms = lazy(() => pages.rooms().then((m) => ({ default: m.Rooms })));
const RoomPage = lazy(() => pages.room().then((m) => ({ default: m.RoomPage })));
const Campus = lazy(() => pages.campus().then((m) => ({ default: m.Campus })));
const EventPage = lazy(() => pages.event().then((m) => ({ default: m.EventPage })));
const Memories = lazy(() => pages.memories().then((m) => ({ default: m.Memories })));
const LetterPage = lazy(() => pages.memories().then((m) => ({ default: m.LetterPage })));
const Messages = lazy(() => pages.messages().then((m) => ({ default: m.Messages })));
const Notices = lazy(() => pages.notices().then((m) => ({ default: m.Notices })));
const Search = lazy(() => pages.search().then((m) => ({ default: m.Search })));
const PersonPage = lazy(() => pages.person().then((m) => ({ default: m.PersonPage })));
const EditPage = lazy(() => pages.edit().then((m) => ({ default: m.EditPage })));
const Settings = lazy(() => pages.settings().then((m) => ({ default: m.Settings })));
const CardPage = lazy(() => pages.card().then((m) => ({ default: m.CardPage })));
const DeskPage = lazy(() => pages.desk().then((m) => ({ default: m.DeskPage })));
const About = lazy(() => pages.about().then((m) => ({ default: m.About })));
const Settle = lazy(() => pages.settle().then((m) => ({ default: m.Settle })));

export function App() {
  const session = useAsk<Session>("/session");
  const here = session.data?.here === true;
  const me = useAsk<Me>(here ? "/me" : null);
  // Someone who has just said who they are goes on to the next steps, though they are no longer new.
  const [settling, setSettling] = useState(false);

  let shown = <Splash />;
  if (session.error) shown = <Trouble of={session.error} again={() => void session.refetch()} />;
  else if (session.data && !here) shown = <Welcome demo={session.data.demo} />;
  else if (me.error instanceof Refused && me.error.code === "suspended") shown = <Trouble of={me.error} />;
  else if (me.error) shown = <Trouble of={me.error} again={() => void me.refetch()} />;
  else if (me.data) {
    shown = (
      <MeContext value={me.data}>
        {me.data.state === "new" || settling ? (
          <Suspense fallback={<Spin />}>
            <Settle me={me.data} begun={() => setSettling(true)} done={() => (void me.refetch(), setSettling(false))} />
          </Suspense>
        ) : (
          <Shell />
        )}
      </MeContext>
    );
  }
  return (
    <>
      {shown}
      <Toasts />
    </>
  );
}

function Splash() {
  const share = useOpening();
  return (
    <div className="splash" role="status" aria-label={say("جارٍ الفتح", "Opening")}>
      <div>
        <Mark size={84} />
        {__DEMO__ && (
          <>
            <span className="opening">
              <span style={{ width: `${Math.round(share * 100)}%` }} />
            </span>
            <p className="dim small">
              {share < 0.9
                ? say("يجري الآن تجهيز الجامعة داخل جهازك", "Setting up the university inside your device")
                : say("الحضور في طريقهم", "Loading profiles")}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Back brings one to where one was on the page, and forward to the top of a new one. */
function useScroll(): void {
  const [path] = useLocation();
  const places = useRef(new Map<string, number>());
  const popped = useRef(false);
  useEffect(() => {
    history.scrollRestoration = "manual";
    const pop = () => (popped.current = true);
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, []);
  useLayoutEffect(() => {
    const kept = places.current;
    scrollTo(0, popped.current ? (kept.get(path) ?? 0) : 0);
    popped.current = false;
    let y = scrollY;
    const mark = () => (y = scrollY);
    addEventListener("scroll", mark, { passive: true });
    return () => {
      removeEventListener("scroll", mark);
      kept.set(path, y);
      memory.write("sutna.moved", "1");
      try {
        sessionStorage.setItem("sutna.moved", "1");
      } catch {
        // Then the way back is the way home.
      }
    };
  }, [path]);
}

const Dot = ({ n }: { n: number }) => (n > 0 ? <span className="dot">{n > 99 ? "99+" : number(n)}</span> : null);

function Shell() {
  const me = useMe();
  const [path] = useLocation();
  const open = useLive();
  const { data: counts } = useAsk<Counts>("/counts");
  // The page over which the composer was opened. Going to another page closes it.
  const [writing, setWriting] = useState<string | null>(null);
  useScroll();
  useEffect(() => {
    // What comes next is fetched while nothing else is happening.
    const later = setTimeout(() => {
      for (const page of [
        pages.campus,
        pages.rooms,
        pages.memories,
        pages.notices,
        pages.messages,
        pages.person,
        pages.event,
        pages.room,
      ])
        void page();
    }, 2500);
    return () => clearTimeout(later);
  }, []);
  const unread = (counts?.notices ?? 0) + (counts?.chats ?? 0) + (counts?.requests ?? 0);
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    void (unread > 0 ? nav.setAppBadge?.(unread) : nav.clearAppBadge?.())?.catch(() => {});
  }, [unread]);

  const inTalk = path.startsWith("/messages/");
  const at = (to: string) =>
    (to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`)) ||
    (to === "/campus" && path.startsWith("/events/")) ||
    (to === "/memories" && path.startsWith("/letters/"));
  const MAIN: [string, IconName, string, string][] = [
    ["/", "house", "الرئيسية", "Home"],
    ["/rooms", "users-three", "المجموعات", "Groups"],
    ["/campus", "compass", "الجامعة", "Campus"],
    ["/memories", "images-square", "الذكريات", "Memories"],
  ];
  const [first, second, third, fourth] = MAIN.map(([to, icon, ar, en]) => (
    <Link href={to} key={to} aria-current={at(to) ? "page" : undefined}>
      <Icon name={icon} full={at(to)} />
      <span>{say(ar, en)}</span>
    </Link>
  ));

  return (
    <div className={`shell${path.startsWith("/messages") ? " wide" : ""}${inTalk ? " talking" : ""}`}>
      <a
        href="#main"
        className="skip"
        onClick={(e) => (e.preventDefault(), document.querySelector<HTMLElement>("#main")?.focus())}
      >
        {say("انتقل إلى المحتوى", "Skip to content")}
      </a>
      <nav className="rail" aria-label={say("صوتنا", "Sutna")}>
        <Link href="/" className="wordmark">
          <Mark size={34} />
          {say("صوتنا", "Sutna")}
        </Link>
        {first}
        <Link href="/search" aria-current={at("/search") ? "page" : undefined}>
          <Icon name="magnifying-glass" full={at("/search")} />
          <span>{say("ابحث", "Search")}</span>
        </Link>
        {second}
        {third}
        {fourth}
        <Link href="/messages" aria-current={at("/messages") ? "page" : undefined}>
          <span className="with-dot">
            <Icon name="chat-circle-dots" full={at("/messages")} />
            <Dot n={(counts?.chats ?? 0) + (counts?.requests ?? 0)} />
          </span>
          <span>{say("الرسائل", "Messages")}</span>
        </Link>
        <Link href="/notices" aria-current={at("/notices") ? "page" : undefined}>
          <span className="with-dot">
            <Icon name="bell" full={at("/notices")} />
            <Dot n={counts?.notices ?? 0} />
          </span>
          <span>{say("الإشعارات", "Notifications")}</span>
        </Link>
        {watches(me) && (
          <Link href="/desk" aria-current={at("/desk") ? "page" : undefined}>
            <Icon name="shield-check" full={at("/desk")} />
            <span>{say("المشرفون", "Moderators")}</span>
          </Link>
        )}
        <button type="button" className="btn main" onClick={() => setWriting(path)}>
          <Icon name="plus" />
          {say("اكتب", "Create")}
        </button>
        <span className="grow" />
        <Link href={`/people/${me.id}`} className="rail-me" aria-current={at(`/people/${me.id}`) ? "page" : undefined}>
          <Avatar of={me} size={38} />
          <bdi className="one-line">{me.name}</bdi>
        </Link>
        <Link href="/settings" aria-current={at("/settings") ? "page" : undefined}>
          <Icon name="gear-six" full={at("/settings")} />
          <span>{say("الإعدادات", "Settings")}</span>
        </Link>
      </nav>

      {path === "/" && (
        <header className="bar">
          <Link href={`/people/${me.id}`} aria-label={say("صفحتي", "Profile")}>
            <Avatar of={me} size={34} />
          </Link>
          <Link href="/" className="wordmark grow">
            <Mark size={28} />
            {say("صوتنا", "Sutna")}
          </Link>
          <Link href="/search" className="round" aria-label={say("ابحث", "Search")}>
            <Icon name="magnifying-glass" />
          </Link>
          <Link href="/messages" className="round">
            <Icon name="chat-circle-dots" label={say("الرسائل", "Messages")} />
            <Dot n={(counts?.chats ?? 0) + (counts?.requests ?? 0)} />
          </Link>
          <Link href="/notices" className="round">
            <Icon name="bell" label={say("الإشعارات", "Notifications")} />
            <Dot n={counts?.notices ?? 0} />
          </Link>
        </header>
      )}

      <main id="main" tabIndex={-1}>
        {!open && !navigator.onLine && (
          <p className="offline" role="status">
            <Icon name="wifi-slash" />
            {say("لا يوجد اتصال بالإنترنت. هذا آخر ما وصل.", "You're offline. Showing the latest saved content.")}
          </p>
        )}
        <Suspense fallback={<Bones />}>
          <Routes>
            <Route path="/" component={Home} />
            <Route path="/rooms" component={Rooms} />
            <Route path="/rooms/:id">{({ id }) => <RoomPage id={id} key={id} />}</Route>
            <Route path="/campus/:part?">{({ part }) => <Campus part={part} />}</Route>
            <Route path="/events/:id">{({ id }) => <EventPage id={id} key={id} />}</Route>
            <Route path="/memories/:year?">{({ year }) => <Memories year={year} />}</Route>
            <Route path="/letters/:id">{({ id }) => <LetterPage id={id} key={id} />}</Route>
            <Route path="/messages/:id?">{({ id }) => <Messages id={id} />}</Route>
            <Route path="/notices" component={Notices} />
            <Route path="/search" component={Search} />
            <Route path="/post/:id">{({ id }) => <PostPage id={id} key={id} />}</Route>
            <Route path="/tag/:tag">{({ tag }) => <Tag tag={decodeURIComponent(tag)} key={tag} />}</Route>
            <Route path="/people/:id">{({ id }) => <PersonPage id={id} key={id} />}</Route>
            <Route path="/me/edit" component={EditPage} />
            <Route path="/saved" component={Saved} />
            <Route path="/card" component={CardPage} />
            <Route path="/settings/:part?">{({ part }) => <Settings part={part} />}</Route>
            <Route path="/desk" component={DeskPage} />
            <Route path="/about" component={About} />
            <Route>
              <Top title={say("غير موجودة", "Page not found")} />
              <Empty shape="t" title={say("هذه الصفحة غير موجودة", "This page isn't available")} />
            </Route>
          </Routes>
        </Suspense>
      </main>

      <aside className="side" aria-label={say("في أرجاء الجامعة", "Explore campus")}>
        <DaySide />
        <MayKnow as="list" />
        <LivelyTags card />
        <p className="dim small quiet">
          <Link href="/about">{say("عن صوتنا", "About Sutna")}</Link> ·{" "}
          <Link href="/settings/privacy">{say("الخصوصية", "Privacy")}</Link>
        </p>
      </aside>

      {!inTalk && (
        <nav className="dock" aria-label={say("الأقسام", "Sections")}>
          {first}
          {second}
          <button type="button" className="write" onClick={() => setWriting(path)} aria-label={say("اكتب", "Create")}>
            <Icon name="plus" />
          </button>
          {third}
          {fourth}
        </nav>
      )}
      {writing === path && <Composer onClose={() => setWriting(null)} />}
    </div>
  );
}

const Tag = ({ tag }: { tag: string }) => (
  <>
    <Top title={`#${tag}`} />
    <Posts
      path={`/tags/${encodeURIComponent(tag)}`}
      empty={<Empty shape="s" title={say("لم يكتب أحد هنا بعد", "No posts yet")} />}
    />
  </>
);

const Saved = () => (
  <>
    <Top title={say("ما حفظته", "Saved")} />
    <Posts
      path="/feed?view=saved"
      empty={
        <Empty shape="u" title={say("لم تحفظ شيئًا بعد", "No saved posts yet")}>
          {say(
            "علامة الحفظ أسفل كل منشور تضعه هنا، ولا يُخطَر أحد بذلك.",
            "Tap the bookmark under a post to save it here. Only you can see what you've saved.",
          )}
        </Empty>
      }
    />
  </>
);
