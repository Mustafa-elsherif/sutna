import type { Card, Person, Post, Project, Story } from "@sutna/core/types";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, stale, useAsk, useDo, usePages } from "../lib/api.ts";
import { teaches, useMe } from "../lib/me.tsx";
import { about, className, programName } from "../lib/places.ts";
import { listed, number, say } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { monthYear } from "../lib/time.ts";
import { Follow, PersonRow } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { RoomRow } from "../parts/room.tsx";
import { Highlights, StoryViewer } from "../parts/story.tsx";
import { Viewer } from "../parts/viewer.tsx";
import { Avatar, Faces, roleName } from "../ui/avatar.tsx";
import { Bones, Empty, More, Spin, Trouble } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { back, Top } from "../ui/top.tsx";
import { ProjectSheet } from "./edit.tsx";
import { Tiles } from "./explore.tsx";
import { Posts } from "./home.tsx";

export function PersonPage({ id }: { id: string }) {
  const me = useMe();
  const { data: p, error, refetch } = useAsk<Person>(`/people/${id}`);
  const [tab, setTab] = useState<"pictures" | "posts" | "about" | "projects">("pictures");
  const [open, setOpen] = useState<"menu" | "report" | "thanks" | "photo" | "followers" | "following" | "story" | null>(null);
  const [, go] = useLocation();
  const { data: stories } = useAsk<Story[]>(p?.story ? `/stories/of/${id}` : null);
  const talk = useDo(() => ask<{ id: string }>("POST", "/chats", { people: [id] }), { done: (c) => go(`/messages/${c.id}`) });
  const answer = useDo((yes: boolean) => ask("PUT", `/me/follow-asks/${id}`, { yes }), {
    done: () => stale(`/people/${id}`, "/me/follow-asks", "/counts"),
  });
  if (error) {
    return (
      <>
        <Top title={say("صفحة شخص", "Profile")} />
        <Trouble of={error} again={() => void refetch()} />
      </>
    );
  }
  if (!p) return <Bones />;
  const mine = p.id === me.id;
  const photo = p.photo ? { id: p.photo, width: 1, height: 1, tint: "#24172c", words: p.name } : null;
  const TABS = [
    ["pictures", "squares-four", say("الصور", "Photos")],
    ["posts", "list-checks", say("المنشورات", "Posts")],
    ["projects", "briefcase", say("المشاريع", "Projects")],
    ["about", "info", say("نبذة", "About")],
  ] as const;
  return (
    <>
      <Top
        title={p.name}
        home={mine}
        end={
          mine ? (
            <>
              <Link href="/card" className="round" aria-label={say("بطاقتي", "My card")}>
                <Icon name="qr-code" />
              </Link>
              <Link href="/settings" className="round" aria-label={say("الإعدادات", "Settings")}>
                <Icon name="gear-six" />
              </Link>
            </>
          ) : (
            <button type="button" className="round" onClick={() => setOpen("menu")} aria-label={say("خيارات", "Options")}>
              <Icon name="dots-three" />
            </button>
          )
        }
      />
      <section className="profile">
        <button
          type="button"
          className={`profile-face${p.story ? ` ring-line${p.story === "seen" ? " seen" : ""}` : ""}`}
          onClick={() => setOpen(p.story ? "story" : "photo")}
          disabled={!photo && !p.story}
          aria-label={p.story ? say("عرض القصة", "View story") : say("الصورة", "Photo")}
        >
          <Avatar of={p} size={88} />
        </button>
        <div className="profile-counts">
          <span>
            <strong>{number(p.posts)}</strong>
            {say("منشورات", p.posts === 1 ? "post" : "posts")}
          </span>
          <button type="button" onClick={() => setOpen("followers")}>
            <strong>{number(p.followers)}</strong>
            {say("متابعون", p.followers === 1 ? "follower" : "followers")}
          </button>
          <button type="button" onClick={() => setOpen("following")}>
            <strong>{number(p.following)}</strong>
            {say("يتابعهم", "following")}
          </button>
        </div>
        <div className="profile-words">
          <p className="strong">
            {listed(roleName(p.role), programName(p.program), p.class_of && className(p.class_of))}
            {p.private && <Icon name="lock-simple" full label={say("حساب خاص", "Private account")} />}
          </p>
          {p.headline && <p dir="auto">{p.headline}</p>}
          {p.listed_as && (
            <p className="dim small">
              {say("في سجل الجامعة: ", "University record: ")}
              <bdi>{p.listed_as}</bdi>
            </p>
          )}
          {!mine && p.follows_me && <p className="dim small">{say("يتابعك", "Follows you")}</p>}
        </div>
        {p.asks_me && (
          <div className="profile-asks">
            <span className="grow">{say("يطلب متابعتك", "Wants to follow you")}</span>
            <button type="button" className="btn main little" onClick={() => answer.mutate(true)}>
              {say("قبول", "Confirm")}
            </button>
            <button type="button" className="btn little" onClick={() => answer.mutate(false)}>
              {say("رفض", "Delete")}
            </button>
          </div>
        )}
        <div className="profile-acts">
          {mine ? (
            <>
              <Link href="/me/edit" className="btn">
                {say("تعديل صفحتي", "Edit profile")}
              </Link>
              <button type="button" className="btn" onClick={() => void share(`/people/${p.id}`, p.name)}>
                {say("مشاركتها", "Share profile")}
              </button>
            </>
          ) : (
            <>
              <Follow who={p} on={p.i_follow} asked={p.asked} little={false} key={`${p.i_follow} ${p.asked}`} />
              {p.takes_messages && (
                <button type="button" className="btn" onClick={() => talk.mutate()} disabled={talk.isPending}>
                  {say("مراسلة", "Message")}
                </button>
              )}
              {teaches(me) && (p.role === "student" || p.role === "graduate") && (
                <button type="button" className="btn" onClick={() => setOpen("thanks")}>
                  {say("توصية", "Recommend")}
                </button>
              )}
            </>
          )}
        </div>
      </section>
      {p.open ? (
        <>
          <Highlights of={p} mine={mine} />
          <div className="tabs icons" role="tablist">
            {TABS.map(([key, icon, words]) => (
              <button type="button" role="tab" key={key} aria-selected={tab === key} onClick={() => setTab(key)}>
                <Icon name={icon} full={tab === key} />
                <span>{words}</span>
              </button>
            ))}
          </div>
          {tab === "pictures" && <Pictures of={p} mine={mine} />}
          {tab === "posts" && (
            <Posts
              path={`/people/${id}/posts`}
              pinned
              empty={<Empty shape="s" title={say("لا توجد منشورات بعد", "No posts yet")} />}
            />
          )}
          {tab === "projects" && <Projects of={p} mine={mine} />}
          {tab === "about" && <About of={p} mine={mine} />}
        </>
      ) : (
        <div className="empty shut">
          <Icon name="lock-simple" />
          <strong>{say("هذا حساب خاص", "This account is private")}</strong>
          <p>
            {p.asked
              ? say("أُرسل طلبك. ستظهر منشوراته هنا إن قبله.", "Your request was sent. Their posts appear here if they accept.")
              : say("تابعه لترى صوره وقصصه.", "Follow to see their photos and stories.")}
          </p>
        </div>
      )}

      {open === "menu" && (
        <Sheet title={p.name} onClose={() => setOpen(null)} narrow>
          <PersonActs of={p} report={() => setOpen("report")} />
        </Sheet>
      )}
      {open === "report" && <ReportSheet kind="person" target={p.id} who={p} onClose={() => setOpen(null)} />}
      {open === "photo" && photo && <Viewer of={[photo]} from={0} onClose={() => setOpen(null)} caption={p.name} />}
      {open === "story" && stories && stories.length > 0 && (
        <StoryViewer of={[{ who: p, items: stories }]} onClose={() => (setOpen(null), stale(`/people/${id}`, "/stories"))} />
      )}
      {open === "thanks" && <ThanksSheet of={p} onClose={() => setOpen(null)} />}
      {(open === "followers" || open === "following") && <Circle of={p} side={open} mine={mine} onClose={() => setOpen(null)} />}
    </>
  );
}

/** What somebody has posted, as pictures: what they pinned first. */
function Pictures({ of: p, mine }: { of: Person; mine: boolean }) {
  const { items, isPending, error, hasNextPage, fetchNextPage, isFetchingNextPage } = usePages<Post>(
    `/people/${p.id}/posts?only=pictures`,
  );
  if (error) return <Trouble of={error} />;
  if (isPending) return <Tiles waiting />;
  if (items.length === 0) {
    return (
      <Empty shape="s" title={say("لا توجد صور بعد", "No photos yet")}>
        {mine && say("الصور التي تنشرها تظهر هنا.", "Photos you post appear here.")}
      </Empty>
    );
  }
  return (
    <>
      <Tiles of={items.toSorted((a, b) => Number(b.pinned) - Number(a.pinned))} />
      <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
    </>
  );
}

function PersonActs({ of: p, report }: { of: Person; report: () => void }) {
  const close = useClose();
  const block = useDo(() => ask("PUT", `/people/${p.id}/block`), {
    done: () => {
      stale("/");
      toast(say("لن يرى أحدكما الآخر مرة أخرى", "Blocked. You won't see each other again."));
      back();
    },
  });
  const turn = useDo(
    ({ what, on }: { what: "mute" | "close"; on: boolean }) => ask(on ? "PUT" : "DELETE", `/people/${p.id}/${what}`),
    {
      done: () => (stale(`/people/${p.id}`, "/feed", "/stories", "/me/close"), close()),
    },
  );
  const out = useDo(() => ask("DELETE", `/me/followers/${p.id}`), {
    done: () => (stale(`/people/${p.id}`), toast(say("لم يعد يتابعك", "Removed from your followers")), close()),
  });
  return (
    <div className="acts">
      <button type="button" onClick={() => (close(), void share(`/people/${p.id}`, p.name))}>
        <Icon name="link-simple" />
        {say("نسخ رابط الصفحة", "Copy link")}
      </button>
      <button type="button" onClick={() => turn.mutate({ what: "close", on: !p.close })}>
        <Icon name="star" full={p.close} />
        <span>
          {p.close ? say("إزالته من المقربين", "Remove from close friends") : say("إضافته إلى المقربين", "Add to close friends")}
          <small>{say("لا يعرف أحد من في قائمتك", "No one can see who is on your list")}</small>
        </span>
      </button>
      <button type="button" onClick={() => turn.mutate({ what: "mute", on: !p.muted })}>
        <Icon name={p.muted ? "bell-ringing" : "bell-slash"} />
        <span>
          {p.muted ? say("إلغاء الكتم", "Unmute") : say("كتم", "Mute")}
          <small>
            {say(
              "تختفي منشوراته وقصصه وإشعاراته، ولا يُخطَر بذلك",
              "Hides their posts, stories and notifications. They won't be told.",
            )}
          </small>
        </span>
      </button>
      {p.follows_me && (
        <button type="button" onClick={() => out.mutate()}>
          <Icon name="user-check" />
          {say("إزالته من متابعيّ", "Remove follower")}
        </button>
      )}
      <button type="button" onClick={report}>
        <Icon name="flag" />
        {say("إبلاغ", "Report")}
      </button>
      <button
        type="button"
        className="bad"
        onClick={() => confirm(say(`هل تحظر ${p.name}؟`, `Block ${p.name}?`)) && block.mutate()}
      >
        <Icon name="prohibit" />
        <span>
          {say("حظر", "Block")}
          <small>
            {say("لن يرى أحدكما الآخر هنا، ولن يُخطَر بذلك", "You won't see each other on Sutna, and they won't be notified")}
          </small>
        </span>
      </button>
    </div>
  );
}

function Circle({
  of: p,
  side,
  mine,
  onClose,
}: {
  of: Person;
  side: "followers" | "following";
  mine: boolean;
  onClose: () => void;
}) {
  const path = `/people/${p.id}/${side}`;
  const out = useDo((id: string) => ask("DELETE", `/me/followers/${id}`), { done: () => stale(path, `/people/${p.id}`) });
  const { data } = useAsk<Card[]>(path);
  return (
    <Sheet title={side === "followers" ? say("متابعون", "Followers") : say("يتابعهم", "Following")} onClose={onClose}>
      {!data && <Spin />}
      {data?.map((c) => (
        <PersonRow
          of={c}
          key={c.id}
          end={
            mine &&
            side === "followers" && (
              <button type="button" className="btn little" onClick={() => out.mutate(c.id)}>
                {say("إزالة", "Remove")}
              </button>
            )
          }
        />
      ))}
      {data?.length === 0 && <p className="dim quiet">{say("لا أحد بعد", "No one yet")}</p>}
    </Sheet>
  );
}

function ThanksSheet({ of: p, onClose }: { of: Person; onClose: () => void }) {
  return (
    <Sheet title={say(`شكر لـ${p.name}`, `Recommend ${p.name}`)} onClose={onClose} narrow>
      <ThanksForm of={p} />
    </Sheet>
  );
}
function ThanksForm({ of: p }: { of: Person }) {
  const close = useClose();
  const [words, setWords] = useState("");
  const [skill, setSkill] = useState("");
  const held = useHeld([words, skill]);
  const send = useDo(() => ask("POST", `/people/${p.id}/thanks`, { words, skill: skill.trim() || null }), {
    done: () => {
      stale(`/people/${p.id}`);
      close();
    },
  });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <p className="dim small">
        {say("يبقى على صفحته باسمك، ويعرّف من يقرؤه بما يتقنه.", "Your recommendation appears on their profile with your name.")}
      </p>
      <textarea
        data-first
        className="input"
        required
        minLength={3}
        maxLength={240}
        value={words}
        onChange={(e) => setWords(e.target.value)}
        placeholder={say("على ماذا؟", "What are you recommending them for?")}
        aria-label={say("على ماذا؟", "What are you recommending them for?")}
        dir="auto"
      />
      <input
        className="input"
        maxLength={40}
        value={skill}
        onChange={(e) => setSkill(e.target.value)}
        placeholder={say("مهارة (اختياري)", "Skill (optional)")}
        aria-label={say("مهارة", "Skill")}
        dir="auto"
      />
      <Held of={held} />
      <button type="submit" className="btn main wide" disabled={!held.ok || words.trim().length < 3 || send.isPending}>
        {say("وجّه له الشكر", "Recommend")}
      </button>
    </form>
  );
}

function Projects({ of: p, mine }: { of: Person; mine: boolean }) {
  const [edit, setEdit] = useState<Project | "new" | null>(null);
  return (
    <section className="block">
      {mine && (
        <button type="button" className="btn soft wide" onClick={() => setEdit("new")}>
          <Icon name="plus" />
          {say("إضافة مشروع", "Add project")}
        </button>
      )}
      {p.projects.map((j) => (
        <article className="project" key={j.id}>
          {j.picture && <Photo of={j.picture} ratio="1.9" sizes="(min-width: 720px) 580px, 92vw" />}
          <div className="row">
            <h2 className="grow" dir="auto">
              {j.title}
            </h2>
            <span className="dim">{j.year}</span>
            {mine && (
              <button type="button" className="round little" onClick={() => setEdit(j)} aria-label={say("تعديل", "Edit")}>
                <Icon name="pencil-simple" />
              </button>
            )}
          </div>
          {j.about && (
            <p dir="auto" className="lines">
              {j.about}
            </p>
          )}
          <div className="row">
            {j.mates.length > 0 && (
              <>
                <Faces of={j.mates.slice(0, 5)} size={28} />
                <span className="dim small grow">{j.mates.map((m) => m.name).join(say("، ", ", "))}</span>
              </>
            )}
            {j.link && (
              <a className="btn little" href={j.link} target="_blank" rel="noopener noreferrer nofollow ugc">
                <Icon name="link-simple" />
                {say("عرضه", "View")}
              </a>
            )}
          </div>
        </article>
      ))}
      {p.projects.length === 0 && !mine && <Empty shape="t" title={say("لا توجد مشاريع بعد", "No projects yet")} />}
      {edit && <ProjectSheet of={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} />}
    </section>
  );
}

function About({ of: p, mine }: { of: Person; mine: boolean }) {
  const drop = useDo((id: string) => ask("DELETE", `/thanks/${id}`), { done: () => stale(`/people/${p.id}`) });
  return (
    <>
      {(p.about || p.skills.length > 0 || p.links.length > 0) && (
        <section className="block">
          {p.about && (
            <p dir="auto" className="lines">
              {p.about}
            </p>
          )}
          {p.skills.length > 0 && (
            <div className="chips">
              {p.skills.map((s) => (
                <span className="chip teal" key={s} dir="auto">
                  {s}
                </span>
              ))}
            </div>
          )}
          {p.links.map((l) => (
            <a key={l} href={l} className="at ltr row tight" target="_blank" rel="me noopener noreferrer nofollow ugc">
              <Icon name="link-simple" />
              {l.replace(/^https:\/\/(www\.)?/, "")}
            </a>
          ))}
        </section>
      )}
      {p.thanks.length > 0 && (
        <section className="block">
          <h2>{say("شكر من أساتذته", "Recommendations from faculty")}</h2>
          {p.thanks.map((t) => (
            <figure className="thanks" key={t.id}>
              <Avatar of={t.giver} size={44} />
              <div className="grow">
                <blockquote dir="auto">{t.words}</blockquote>
                <figcaption className="dim small">
                  <Link href={`/people/${t.giver.id}`} className="strong">
                    <bdi>{t.giver.name}</bdi>
                  </Link>
                  {" · "}
                  {about(t.giver)}
                </figcaption>
              </div>
              {t.skill && <span className="chip coral">{t.skill}</span>}
              {mine && (
                <button
                  type="button"
                  className="round little"
                  onClick={() => confirm(say("هل تزيله من صفحتك؟", "Remove from your profile?")) && drop.mutate(t.id)}
                  aria-label={say("إزالة", "Remove")}
                >
                  <Icon name="x" />
                </button>
              )}
            </figure>
          ))}
        </section>
      )}
      {p.rooms.length > 0 && (
        <section className="block">
          <h2>{say("في المجموعات", "Groups")}</h2>
          {p.rooms.map((r) => (
            <RoomRow of={r} key={r.id} />
          ))}
        </section>
      )}
      <p className="dim small quiet">
        {say(`على صوتنا منذ ${monthYear(p.joined_at)}`, `On Sutna since ${monthYear(p.joined_at)}`)}
      </p>
    </>
  );
}
