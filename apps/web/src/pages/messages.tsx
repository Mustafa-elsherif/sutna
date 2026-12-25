import type { Card, ChatCard, Message } from "@sutna/core/types";
import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, stale, useAsk, useDo, usePages } from "../lib/api.ts";
import { hearLive } from "../lib/live.ts";
import { useMe } from "../lib/me.tsx";
import { about } from "../lib/places.ts";
import { listed, number, say } from "../lib/say.ts";
import { ago, clock, daysAway, fullDate } from "../lib/time.ts";
import { PeoplePicker } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { firstName } from "../parts/composer.tsx";
import { Viewer } from "../parts/viewer.tsx";
import { Avatar, Faces } from "../ui/avatar.tsx";
import { Empty, More, Spin, Trouble } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { Chosen, usePictures } from "../ui/picker.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { back, Top } from "../ui/top.tsx";
import { readable, Words } from "../ui/words.tsx";

const nameOf = (c: ChatCard): string => c.title ?? c.people[0]?.name ?? say("شخص غادر صوتنا", "Former member");

function ChatFace({ of: c, size = 50 }: { of: ChatCard; size?: number }) {
  if (c.title === null || c.people.length === 1) return <Avatar of={c.people[0] ?? null} size={size} />;
  return (
    <span className="circle-face" style={{ width: size, height: size }}>
      {c.people.slice(0, 2).map((p) => (
        <Avatar of={p} key={p.id} size={size * 0.66} />
      ))}
    </span>
  );
}

export function Messages({ id }: { id?: string }) {
  return (
    <div className={id ? "talk one" : "talk"}>
      <ChatList chosen={id} />
      {id ? (
        <Chat key={id} id={id} />
      ) : (
        <div className="talk-none">
          <Empty shape="s" title={say("اختر شخصًا لمراسلته", "Select a conversation")} />
        </div>
      )}
    </div>
  );
}

function ChatList({ chosen }: { chosen?: string }) {
  const { data, error } = useAsk<ChatCard[]>("/chats");
  const [view, setView] = useState<"known" | "requests">("known");
  const [making, setMaking] = useState(false);
  const requests = data?.filter((c) => !c.known) ?? [];
  const shown = view === "requests" ? requests : (data?.filter((c) => c.known) ?? []);
  return (
    <section className="talk-list">
      <Top
        home
        title={say("الرسائل", "Messages")}
        end={
          <button type="button" className="round" onClick={() => setMaking(true)} aria-label={say("رسالة جديدة", "New message")}>
            <Icon name="note-pencil" />
          </button>
        }
      />
      {requests.length > 0 && (
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={view === "known"} onClick={() => setView("known")}>
            {say("رسائلي", "Inbox")}
          </button>
          <button type="button" role="tab" aria-selected={view === "requests"} onClick={() => setView("requests")}>
            {say("طلبات", "Requests")}
            <span className="new-count">{number(requests.length)}</span>
          </button>
        </div>
      )}
      {error && <Trouble of={error} />}
      {!data && !error && <Spin />}
      {shown.map((c) => (
        <Link
          href={`/messages/${c.id}`}
          key={c.id}
          className={`chat-row${c.unread > 0 ? " new" : ""}`}
          aria-current={c.id === chosen ? "page" : undefined}
        >
          <ChatFace of={c} />
          <span className="grow">
            <bdi className="strong">{nameOf(c)}</bdi>
            <span className="dim small one-line" dir="auto">
              {c.last
                ? `${c.last.mine ? say("أنت: ", "You: ") : ""}${c.last.words || (c.last.post ? say("منشور", "Post") : c.last.picture ? say("صورة", "Photo") : "")}`
                : say("لا توجد رسائل بعد", "No messages yet")}
            </span>
          </span>
          <span className="chat-end">
            {c.last && <span className="dim small">{ago(c.last.at)}</span>}
            {c.unread > 0 ? (
              <span className="new-count">{c.unread > 99 ? "+99" : number(c.unread)}</span>
            ) : (
              c.hushed && <Icon name="bell-slash" label={say("صامت", "Muted")} />
            )}
          </span>
        </Link>
      ))}
      {data && shown.length === 0 && (
        <Empty shape="s" title={say("لا توجد رسائل بعد", "No messages yet")}>
          {say("راسل أحدًا من صفحته، أو أنشئ مجموعة.", "Message someone from their profile, or start a group chat.")}
        </Empty>
      )}
      {making && <NewChat onClose={() => setMaking(false)} />}
    </section>
  );
}

function NewChat({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={say("رسالة جديدة", "New message")} onClose={onClose}>
      <NewChatForm />
    </Sheet>
  );
}
function NewChatForm() {
  const close = useClose();
  const [, go] = useLocation();
  const [chosen, setChosen] = useState<Card[]>([]);
  const [title, setTitle] = useState("");
  const circle = chosen.length > 1;
  const open = useDo(() => ask<ChatCard>("POST", "/chats", { people: chosen.map((c) => c.id), ...(circle ? { title } : {}) }), {
    done: ({ id }) => {
      stale("/chats");
      close();
      go(`/messages/${id}`);
    },
  });
  return (
    <div className="stack">
      {circle && (
        <input
          className="input"
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={say("اسم المجموعة", "Group chat name")}
          aria-label={say("اسم المجموعة", "Group chat name")}
          dir="auto"
        />
      )}
      <PeoplePicker chosen={chosen} set={setChosen} />
      <button
        type="button"
        className="btn main wide"
        disabled={chosen.length === 0 || (circle && !title.trim()) || open.isPending}
        onClick={() => open.mutate()}
      >
        {circle ? say("إنشاء المجموعة", "Create group chat") : say("ابدأ", "Start chat")}
      </button>
    </div>
  );
}

type Opened = ChatCard & { read: { person: string; at: string }[] };

function Chat({ id }: { id: string }) {
  const me = useMe();
  const path = `/chats/${id}/messages`;
  const { data: chat, error } = useAsk<Opened>(`/chats/${id}`);
  const { items, hasNextPage, fetchNextPage, isFetchingNextPage, isPending } = usePages<Message>(path);
  const [menu, setMenu] = useState<"menu" | "add" | null>(null);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [to, setTo] = useState<Message | null>(null);
  const newest = items[0]?.id;

  useEffect(
    () =>
      hearLive((e) => {
        if (!("chat" in e) || e.chat !== id) return;
        if (e.kind === "message" || e.kind === "unsaid") stale(path);
        if (e.kind === "read") stale(`/chats/${id}`);
        if (e.kind === "message") setTyping({});
        if (e.kind === "typing") setTyping((t) => ({ ...t, [e.person]: Date.now() }));
      }),
    [id, path],
  );
  useEffect(() => {
    const names = Object.keys(typing);
    if (names.length === 0) return;
    const tidy = setTimeout(
      () => setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, at]) => Date.now() - at < 5000))),
      5200,
    );
    return () => clearTimeout(tidy);
  }, [typing]);
  // Reading is told when the page is really in front of someone.
  const loaded = chat !== undefined;
  useEffect(() => {
    if (!newest || !loaded) return;
    const tell = () => {
      if (document.visibilityState !== "visible") return;
      void ask("PUT", `/chats/${id}/read`).then(
        () => stale("/counts", "/chats"),
        () => {},
      );
      document.removeEventListener("visibilitychange", tell);
    };
    tell();
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [newest, id, loaded]);

  if (error) {
    return (
      <section className="talk-chat">
        <Top title={say("رسائل", "Messages")} />
        <Trouble of={error} />
      </section>
    );
  }
  if (!chat) return <section className="talk-chat">{<Spin />}</section>;
  const writers = chat.people.filter((p) => typing[p.id]);
  const other = chat.title === null ? chat.people[0] : undefined;
  const readTo = Math.max(0, ...chat.read.map((r) => Date.parse(r.at)));
  const lastMine = items.find((m) => m.mine);

  return (
    <section className="talk-chat">
      <header className="top">
        <button type="button" className="round back" onClick={back} aria-label={say("رجوع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <Link
          href={other ? `/people/${other.id}` : "#"}
          className="row grow"
          onClick={(e) => !other && (e.preventDefault(), setMenu("menu"))}
        >
          <ChatFace of={chat} size={40} />
          <span className="grow">
            <bdi className="strong one-line" role="heading" aria-level={1}>
              {nameOf(chat)}
            </bdi>
            <span className="dim small one-line">
              {writers.length > 0
                ? say(`${firstName(writers[0]?.name ?? "")} يكتب الآن…`, `${firstName(writers[0]?.name ?? "")} is writing…`)
                : other
                  ? about(other)
                  : listed(...chat.people.map((p) => firstName(p.name)))}
            </span>
          </span>
        </Link>
        <button type="button" className="round" onClick={() => setMenu("menu")} aria-label={say("خيارات", "Options")}>
          <Icon name="dots-three" />
        </button>
      </header>
      <div className="lines-box">
        {isPending && <Spin />}
        {items.map((m, i) => {
          const older = items[i + 1];
          const day = !older || new Date(older.at).toDateString() !== new Date(m.at).toDateString();
          const same = older && !day && older.author?.id === m.author?.id && Date.parse(m.at) - Date.parse(older.at) < 5 * 60_000;
          const last = items[i - 1]?.author?.id !== m.author?.id;
          return (
            <Fragment key={m.id}>
              {m.id === lastMine?.id && Date.parse(m.at) <= readTo && (
                <span className="read-mark dim">
                  <Icon name="checks" />
                  {say("تمت القراءة", "Seen")}
                </span>
              )}
              <Line of={m} path={path} named={chat.title !== null && !m.mine && !same} tail={last} reply={setTo} />
              {day && (
                <span className="day-mark dim">
                  {Math.abs(daysAway(m.at)) < 7 ? (daysAway(m.at) === 0 ? say("اليوم", "Today") : ago(m.at)) : fullDate(m.at)}
                </span>
              )}
            </Fragment>
          );
        })}
        <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
      </div>
      {chat.known ? (
        chat.waits ? (
          <p className="tip">
            <Icon name="hourglass-medium" />
            {say(
              "وصلت رسالتك. يمكنك المتابعة حين يرد أو يقبل المحادثة.",
              "Your message was delivered. You can write again once they reply or accept.",
            )}
          </p>
        ) : chat.open ? (
          <Say id={id} path={path} to={to} drop={() => setTo(null)} />
        ) : (
          <p className="tip">{say("لن تتمكنا من التراسل هنا.", "You can't message each other.")}</p>
        )
      ) : (
        <Stranger chat={chat} me={me.id} />
      )}
      {menu && (
        <Sheet title={nameOf(chat)} onClose={() => setMenu(null)} narrow>
          <ChatActs chat={chat} />
        </Sheet>
      )}
    </section>
  );
}

function Line({
  of: m,
  path,
  named,
  tail,
  reply,
}: {
  of: Message;
  path: string;
  named: boolean;
  tail: boolean;
  reply: (to: Message) => void;
}) {
  const heart = useDo((on: boolean) => ask("PUT", `/messages/${m.id}/heart`, { on }), { done: () => stale(path) });
  const [open, setOpen] = useState<"acts" | "picture" | "report" | null>(null);
  return (
    <div className={`line${m.mine ? " mine" : ""}${tail ? " tail" : ""}`}>
      {/* A touch anywhere on the message opens what can be done with it. The hour is the button that
          the keyboard and a screen reader find. */}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        className="said"
        onClick={(e) =>
          !(e.target as HTMLElement).closest("a, button") &&
          !getSelection()?.toString() &&
          setOpen(m.picture && !m.words ? "picture" : "acts")
        }
        onDoubleClick={() => heart.mutate(!m.hearted)}
        onContextMenu={(e) => (e.preventDefault(), setOpen("acts"))}
      >
        {named && <bdi className="strong small">{m.author?.name ?? say("شخص غادر صوتنا", "Former member")}</bdi>}
        {m.answers && (
          <span className="quoted" dir="auto">
            <Icon name="arrow-bend-up-left" />
            {m.answers.words || say("صورة", "Photo")}
          </span>
        )}
        {m.story && (
          <span className="quoted story-quote">
            {m.story.picture ? (
              <Photo of={m.story.picture} ratio="0.7" sizes="60px" />
            ) : (
              <span className={`story-dot ${m.story.tint}`} />
            )}
            <span className="grow">
              <small>
                {m.mine ? say("ردك على قصته", "You replied to their story") : say("رد على قصتك", "Replied to your story")}
              </small>
              <span dir="auto">{m.story.words}</span>
            </span>
          </span>
        )}
        {m.post && (
          <Link href={`/post/${m.post.id}`} className="passed-on">
            <span className="row">
              <Avatar of={m.post.author} size={24} />
              <bdi className="strong small">{m.post.author.name}</bdi>
            </span>
            {m.post.picture && <Photo of={m.post.picture} ratio="1.2" sizes="240px" />}
            {m.post.words && <span dir="auto">{readable(m.post.words)}</span>}
          </Link>
        )}
        {!m.post && !m.words && !m.picture && (
          <span className="passed-on none dim">{say("هذا المنشور غير متاح لك", "This post isn't available to you")}</span>
        )}
        {m.picture && <Photo of={m.picture} sizes="260px" ratio={String(Math.max(0.7, m.picture.width / m.picture.height))} />}
        {m.words && <Words of={m.words} />}
        <button
          type="button"
          className="said-at"
          onClick={() => setOpen("acts")}
          aria-label={say(`خيارات الرسالة، ${clock(m.at)}`, `Message options, ${clock(m.at)}`)}
        >
          <time dateTime={m.at}>{clock(m.at)}</time>
        </button>
        {m.hearts > 0 && (
          <span className="hearts">
            <Icon name="heart" full label={say("إعجاب", "Liked")} />
            {m.hearts > 1 && number(m.hearts)}
          </span>
        )}
      </div>
      {open === "picture" && m.picture && <Viewer of={[m.picture]} from={0} onClose={() => setOpen(null)} />}
      {open === "acts" && (
        <Sheet title={say("الرسالة", "Message")} onClose={() => setOpen(null)} narrow>
          <LineActs of={m} path={path} then={setOpen} reply={() => reply(m)} heart={() => heart.mutate(!m.hearted)} />
        </Sheet>
      )}
      {open === "report" && <ReportSheet kind="message" target={m.id} who={m.author} onClose={() => setOpen(null)} />}
    </div>
  );
}

function LineActs({
  of: m,
  path,
  then,
  reply,
  heart,
}: {
  of: Message;
  path: string;
  then: (what: "picture" | "report") => void;
  reply: () => void;
  heart: () => void;
}) {
  const close = useClose();
  const unsay = useDo(() => ask("DELETE", `/messages/${m.id}`), {
    done: () => {
      stale(path, "/chats");
      close();
    },
  });
  return (
    <div className="acts">
      <button type="button" onClick={() => (heart(), close())}>
        <Icon name="heart" full={m.hearted} />
        {m.hearted ? say("إلغاء الإعجاب", "Unlike") : say("إعجاب", "Like")}
      </button>
      <button type="button" onClick={() => (close(), reply())}>
        <Icon name="arrow-bend-up-left" />
        {say("رد", "Reply")}
      </button>
      {m.words && (
        <button type="button" onClick={() => void navigator.clipboard.writeText(m.words).then(close, close)}>
          <Icon name="copy" />
          {say("نسخ", "Copy")}
        </button>
      )}
      {m.picture && (
        <button type="button" onClick={() => then("picture")}>
          <Icon name="image" />
          {say("فتح الصورة", "View photo")}
        </button>
      )}
      {m.mine ? (
        <button type="button" className="bad" onClick={() => unsay.mutate()}>
          <Icon name="trash" />
          {say("حذفها لدى الجميع", "Delete for everyone")}
        </button>
      ) : (
        <button type="button" onClick={() => then("report")}>
          <Icon name="flag" />
          {say("إبلاغ", "Report")}
        </button>
      )}
    </div>
  );
}

function Say({ id, path, to, drop }: { id: string; path: string; to: Message | null; drop: () => void }) {
  const [words, setWords] = useState("");
  const pictures = usePictures([], 1);
  const told = useRef(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const picture = pictures.pictures[0];
  const held = useHeld(words, { long: true, contact: true });
  useEffect(() => {
    if (to) box.current?.focus();
  }, [to]);
  const send = useDo((what: { words: string; picture: string | null; answers?: string }) => ask<Message>("POST", path, what), {
    done: () => stale(path, "/chats"),
    undo: (what) => setWords((w) => w || what.words),
  });
  const go = () => {
    const said = words.trim();
    if ((!said && !picture) || !held.ok) return;
    setWords("");
    pictures.setPictures([]);
    send.mutate({ words: said, picture: picture?.id ?? null, ...(to ? { answers: to.id } : {}) });
    drop();
    box.current?.focus();
  };
  return (
    <form
      className="say-form"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      {to && (
        <p className="dim small row replying">
          <Icon name="arrow-bend-up-left" />
          <span className="grow one-line" dir="auto">
            {to.words || say("صورة", "Photo")}
          </span>
          <button type="button" className="round little" onClick={drop} aria-label={say("إلغاء الرد", "Cancel reply")}>
            <Icon name="x" />
          </button>
        </p>
      )}
      <Chosen of={pictures} />
      <Held of={held} />
      <div className="row">
        <button type="button" className="round" onClick={pictures.choose} aria-label={say("صورة", "Photo")}>
          <Icon name="image" />
        </button>
        {pictures.field}
        <textarea
          ref={box}
          className="input"
          rows={1}
          maxLength={4000}
          dir="auto"
          value={words}
          placeholder={say("اكتب رسالة", "Write a message")}
          aria-label={say("رسالة", "Message")}
          onChange={(e) => {
            setWords(e.target.value);
            if (Date.now() - told.current > 3500) {
              told.current = Date.now();
              void ask("PUT", `/chats/${id}/typing`).catch(() => {});
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              go();
            }
          }}
        />
        <button
          type="submit"
          className="round send"
          disabled={(!words.trim() && !picture) || pictures.busy || !held.ok}
          aria-label={say("إرسال", "Send")}
        >
          <Icon name="paper-plane-tilt" full />
        </button>
      </div>
    </form>
  );
}

/** A first message from someone one does not follow. They are not told that it was read. */
function Stranger({ chat, me }: { chat: Opened; me: string }) {
  const [, go] = useLocation();
  const [report, setReport] = useState(false);
  const other = chat.people[0];
  const take = useDo(() => ask("PATCH", `/chats/${chat.id}`, { known: true }), { done: () => stale("/chats", "/counts") });
  const no = useDo(() => ask("PUT", `/chats/${chat.id}/declined`), {
    done: () => {
      stale("/chats", "/counts");
      go("/messages", { replace: true });
    },
  });
  const block = useDo(() => ask("PUT", `/people/${other?.id}/block`), {
    done: () => {
      stale("/");
      go("/messages", { replace: true });
    },
  });
  if (!other || other.id === me) return null;
  return (
    <div className="stranger">
      <p className="small">
        {say(
          `أنت لا تتابع ${other.name}. لا يعرف أنك قرأت الرسالة، ولا يستطيع إرسال غيرها حتى تقبل.`,
          `You don't follow ${other.name}. They can't see that you read this, or write again, until you accept.`,
        )}
      </p>
      <div className="row">
        <button type="button" className="btn main grow" onClick={() => take.mutate()}>
          {say("قبول", "Accept")}
        </button>
        <button type="button" className="btn grow" onClick={() => no.mutate()}>
          {say("رفض", "Decline")}
        </button>
      </div>
      <div className="row more-ways">
        <button type="button" className="at" onClick={() => setReport(true)}>
          {say("إبلاغ", "Report")}
        </button>
        <button type="button" className="at bad" onClick={() => block.mutate()}>
          {say("حظر", "Block")}
        </button>
      </div>
      {report && <ReportSheet kind="person" target={other.id} who={other} onClose={() => setReport(false)} />}
    </div>
  );
}

function ChatActs({ chat }: { chat: Opened }) {
  const close = useClose();
  const [, go] = useLocation();
  const [adding, setAdding] = useState(false);
  const [chosen, setChosen] = useState<Card[]>([]);
  const [title, setTitle] = useState(chat.title ?? "");
  const mend = useDo((change: Record<string, unknown>) => ask("PATCH", `/chats/${chat.id}`, change), {
    done: () => {
      stale("/chats");
      close();
    },
  });
  const add = useDo(() => ask("POST", `/chats/${chat.id}/people`, { people: chosen.map((c) => c.id) }), {
    done: () => {
      stale("/chats");
      close();
    },
  });
  const leave = useDo(() => ask("DELETE", `/chats/${chat.id}`), {
    done: () => {
      stale("/chats");
      go("/messages", { replace: true });
    },
  });
  if (adding) {
    return (
      <div className="stack">
        <PeoplePicker chosen={chosen} set={setChosen} />
        <button type="button" className="btn main wide" disabled={chosen.length === 0} onClick={() => add.mutate()}>
          {say("إضافتهم", "Add them")}
        </button>
      </div>
    );
  }
  return (
    <>
      {chat.title !== null && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            mend.mutate({ title });
          }}
        >
          <input
            className="input grow"
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={say("اسم المجموعة", "Group chat name")}
            dir="auto"
          />
          <button type="submit" className="btn little" disabled={!title.trim() || title === chat.title}>
            {say("تغيير", "Change")}
          </button>
        </form>
      )}
      {chat.title !== null && (
        <div className="row people-line">
          <Faces of={chat.people.slice(0, 8)} size={32} />
          <span className="dim small">{number(chat.people.length + 1)}</span>
        </div>
      )}
      <div className="acts">
        <button type="button" onClick={() => mend.mutate({ hushed: !chat.hushed })}>
          <Icon name={chat.hushed ? "bell-ringing" : "bell-slash"} />
          {chat.hushed ? say("إلغاء الكتم", "Unmute") : say("كتم", "Mute")}
        </button>
        {chat.title !== null && (
          <>
            <button type="button" onClick={() => setAdding(true)}>
              <Icon name="user-plus" />
              {say("إضافة أشخاص", "Add people")}
            </button>
            <button type="button" className="bad" onClick={() => leave.mutate()}>
              <Icon name="door" />
              {say("مغادرة المجموعة", "Leave chat")}
            </button>
          </>
        )}
      </div>
    </>
  );
}
