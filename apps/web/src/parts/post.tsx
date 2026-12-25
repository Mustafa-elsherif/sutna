import type { Post, PostKind } from "@sutna/core/types";
import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, mendPost, stale, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { brief, className, programName, schoolName } from "../lib/places.ts";
import { CHEERED, many, number, say, SEATS, VOTES } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { ago, dayMonth, until } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Words } from "../ui/words.tsx";
import { Cheer, CheerMark } from "./cheer.tsx";
import { Composer } from "./composer.tsx";
import { ReportSheet } from "./report.tsx";
import { Gallery } from "./viewer.tsx";

export const KINDS: Record<PostKind, { icon: IconName; ar: string; en: string; tint: string }> = {
  post: { icon: "note-pencil", ar: "منشور", en: "Post", tint: "" },
  question: { icon: "question", ar: "سؤال", en: "Question", tint: "purple" },
  team: { icon: "handshake", ar: "بحث عن فريق", en: "Looking for a team", tint: "teal" },
  lost: { icon: "binoculars", ar: "مفقود", en: "Lost", tint: "coral" },
  found: { icon: "package", ar: "معثور عليه", en: "Found", tint: "teal" },
  notice: { icon: "megaphone-simple", ar: "إعلان", en: "Announcement", tint: "coral" },
};

export function audienceName(p: Pick<Post, "audience" | "audience_is">): { icon: IconName; words: string } {
  switch (p.audience) {
    case "school":
      return { icon: "buildings", words: schoolName(p.audience_is) };
    case "program":
      return { icon: "book-open", words: programName(p.audience_is) };
    case "class":
      return { icon: "graduation-cap", words: className(p.audience_is ?? "") };
    case "followers":
      return { icon: "user-check", words: say("المتابعون", "Followers") };
    case "room":
      return { icon: "users-three", words: say("المجموعة", "Group") };
    default:
      return { icon: "globe-simple", words: say("الجامعة كلها", "The whole university") };
  }
}

export function PostCard({ post, whole = false }: { post: Post; whole?: boolean }) {
  const [menu, setMenu] = useState(false);
  const [just, setJust] = useState(false);
  const [, go] = useLocation();
  const kind = KINDS[post.kind];
  const seen = audienceName(post);
  const keep = useDo((on: boolean) => ask(on ? "PUT" : "DELETE", `/posts/${post.id}/saved`), {
    done: (_, on) => {
      stale("/feed?view=saved");
      if (on) toast(say("تم الحفظ", "Saved"));
    },
    undo: (on) => mendPost(post.id, (p) => ({ ...p, saved: !on })),
  });

  return (
    <article
      className={whole ? "post whole" : "post"}
      aria-label={`${kind[say("ar", "en") as "ar" | "en"]}: ${post.author?.name ?? say("دون اسم", "Anonymous")}`}
    >
      <header className="post-head">
        {post.author ? (
          <Link href={`/people/${post.author.id}`} tabIndex={-1} aria-hidden>
            <Avatar of={post.author} size={44} />
          </Link>
        ) : (
          <Avatar of={null} size={44} />
        )}
        <div className="grow">
          <div className="post-by">
            {post.author ? (
              <Link href={`/people/${post.author.id}`} className="strong">
                <bdi>{post.author.name}</bdi>
              </Link>
            ) : (
              <span className="strong">
                {post.mine ? say("أنت، دون ذكر اسمك", "You (anonymous)") : say("أحد أفراد الجامعة", "Anonymous member")}
              </span>
            )}
            {post.room && (
              <>
                <Icon name="caret-right" />
                <Link href={`/rooms/${post.room.id}`} className={`strong room-name ${post.room.tint}`}>
                  <bdi>{post.room.name}</bdi>
                  {post.room.official && <Icon name="seal-check" full />}
                </Link>
              </>
            )}
          </div>
          <div className="dim post-when">
            {post.author && !post.room && <span className="post-about">{brief(post.author)}</span>}
            <Link href={`/post/${post.id}`} title={new Date(post.at).toLocaleString(say("ar-EG-u-nu-latn", "en-GB"))}>
              {ago(post.at)}
              {post.changed && ` · ${say("مُعدَّل", "edited")}`}
            </Link>
            {!post.room && (
              <span title={seen.words}>
                <Icon name={seen.icon} label={seen.words} />
              </span>
            )}
          </div>
        </div>
        <button type="button" className="round little" onClick={() => setMenu(true)} aria-label={say("خيارات", "Options")}>
          <Icon name="dots-three" />
        </button>
      </header>

      <Band post={post} />
      {post.pictures.length > 0 ? <Gallery of={post.pictures} /> : <Said post={post} whole={whole} />}
      <footer className="post-acts">
        <Cheer post={post} />
        <button
          type="button"
          className="act"
          aria-label={[
            post.kind === "question" ? say("إجابة", "Answer") : say("تعليق", "Comment"),
            post.remarks > 0 && number(post.remarks),
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => {
            if (whole) document.querySelector<HTMLElement>("#remark")?.focus();
            else go(`/post/${post.id}`);
          }}
        >
          <Icon name="chat-circle" />
          {post.remarks > 0 && <span>{number(post.remarks)}</span>}
        </button>
        <button
          type="button"
          className="act"
          aria-label={say("إرسال", "Share")}
          onClick={() => void share(`/post/${post.id}`, post.words.slice(0, 80))}
        >
          <Icon name="paper-plane-tilt" />
        </button>
        <span className="grow" />
        <button
          type="button"
          className={post.saved ? `act given${just ? " just" : ""}` : "act"}
          aria-pressed={post.saved}
          aria-label={say("حفظ", "Save")}
          onClick={() => {
            setJust(!post.saved);
            mendPost(post.id, (p) => ({ ...p, saved: !post.saved }));
            keep.mutate(!post.saved);
          }}
        >
          <Icon name="bookmark-simple" full={post.saved} />
        </button>
      </footer>
      {post.pictures.length > 0 && <Said post={post} whole={whole} />}
      {whole && post.cheers > 0 && (
        <p className="marks dim small">
          {post.kinds.slice(0, 4).map((k) => (
            <CheerMark key={k} kind={k} />
          ))}
          {many(post.cheers, CHEERED)}
        </p>
      )}
      {!whole && post.remarks > 0 && (
        <Link href={`/post/${post.id}`} className="dim small see-all">
          {post.kind === "question"
            ? say("عرض الإجابات", post.remarks === 1 ? "View 1 answer" : `View all ${number(post.remarks)} answers`)
            : say("عرض التعليقات", post.remarks === 1 ? "View 1 comment" : `View all ${number(post.remarks)} comments`)}
        </Link>
      )}
      {menu && <PostMenu post={post} onClose={() => setMenu(false)} />}
    </article>
  );
}

/** What was written, and what belongs to it. Under the pictures when there are any. */
const Said = ({ post, whole }: { post: Post; whole: boolean }) => (
  <>
    {post.words && <Words of={post.words} clamp={!whole} />}
    <Particulars post={post} />
    {post.poll && <PollBox post={post} />}
  </>
);

function Band({ post }: { post: Post }) {
  if (post.kind === "post") return null;
  const { icon, ar, en, tint } = KINDS[post.kind];
  const settled = {
    question: say("أُجيب عنه", "Answered"),
    team: say("اكتمل الفريق", "Team complete"),
    lost: say("أُعيدت", "Returned"),
    found: say("أُعيدت إلى صاحبها", "Mark as returned"),
  }[post.kind as string];
  return (
    <div className="chips band">
      <span className={`chip ${tint}`}>
        <Icon name={icon} full />
        {say(ar, en)}
      </span>
      {post.settled && settled && (
        <span className="chip teal">
          <Icon name="check" />
          {settled}
        </span>
      )}
    </div>
  );
}

function Particulars({ post }: { post: Post }) {
  const { seats, skills = [], until: day, place } = post.details;
  if (post.kind === "team") {
    return (
      <div className="particulars">
        {seats && (
          <span className="chip">
            <Icon name="user-plus" />
            {say(`متاح ${many(seats, SEATS)}`, `${many(seats, SEATS)} open`)}
          </span>
        )}
        {skills.map((s) => (
          <span className="chip teal" key={s} dir="auto">
            {s}
          </span>
        ))}
        {day && !post.settled && (
          <span className="chip">
            <Icon name="clock" />
            {until(day)}
          </span>
        )}
        <Talk post={post} words={say("تواصل معهم", "Contact")} />
      </div>
    );
  }
  if (post.kind === "lost" || post.kind === "found") {
    return (
      <div className="particulars">
        {place && (
          <span className="chip" dir="auto">
            <Icon name="map-pin" />
            {place}
          </span>
        )}
        <Talk post={post} words={post.kind === "lost" ? say("وجدتها", "I found this") : say("هذه لي", "This is mine")} />
      </div>
    );
  }
  return null;
}

/** Write to whoever posted, from the post itself. */
function Talk({ post, words }: { post: Post; words: string }) {
  const [, go] = useLocation();
  const open = useDo(() => ask<{ id: string }>("POST", "/chats", { people: [post.author?.id] }), {
    done: ({ id }) => go(`/messages/${id}`),
  });
  if (post.mine || post.settled || !post.author) return null;
  return (
    <button type="button" className="btn soft little" onClick={() => open.mutate()} disabled={open.isPending}>
      <Icon name="chat-circle-dots" />
      {words}
    </button>
  );
}

function PollBox({ post }: { post: Post }) {
  const poll = post.poll as NonNullable<Post["poll"]>;
  const over = Date.parse(poll.ends_at) <= Date.now();
  const all = poll.choices.reduce((n, c) => n + c.votes, 0);
  const vote = useDo((place: number) => ask<Post>("POST", `/posts/${post.id}/vote`, { place }), {
    done: (p) => mendPost(post.id, () => p),
  });
  return (
    <div className="poll">
      {poll.choices.map((c) => {
        const share = all ? Math.round((c.votes / all) * 100) : 0;
        return poll.told || over ? (
          <div className={poll.mine === c.place ? "choice mine" : "choice"} key={c.place}>
            <span className="fill" style={{ width: `${share}%` }} />
            <span className="grow" dir="auto">
              {c.words}
            </span>
            {poll.mine === c.place && <Icon name="check" />}
            <span className="strong">{number(share)}%</span>
          </div>
        ) : (
          <button type="button" className="choice" key={c.place} onClick={() => vote.mutate(c.place)} disabled={vote.isPending}>
            <span className="grow" dir="auto">
              {c.words}
            </span>
          </button>
        );
      })}
      <p className="dim small">
        {poll.told || over ? `${many(all, VOTES)} · ` : ""}
        {over ? say("انتهى", "Closed") : say(`حتى ${dayMonth(poll.ends_at)}`, `Until ${dayMonth(poll.ends_at)}`)}
        {!poll.told &&
          !over &&
          ` · ${say("تظهر النتيجة بعد التصويت، ولا أحد يعرف صوتك", "Vote to see the results. Your vote is private.")}`}
      </p>
    </div>
  );
}

function PostMenu({ post, onClose }: { post: Post; onClose: () => void }) {
  const me = useMe();
  const [then, setThen] = useState<"edit" | "report" | null>(null);
  if (then === "edit") return <Composer edit={post} onClose={onClose} />;
  if (then === "report") return <ReportSheet kind="post" target={post.id} onClose={onClose} />;
  return (
    <Sheet title={say("خيارات", "Options")} onClose={onClose} narrow>
      <PostActs post={post} me={me.id} then={setThen} />
    </Sheet>
  );
}

function PostActs({ post, me, then }: { post: Post; me: string; then: (what: "edit" | "report") => void }) {
  const close = useClose();
  const [path, go] = useLocation();
  const settle = useDo((settled: boolean) => ask<Post>("PATCH", `/posts/${post.id}`, { settled }), {
    done: (p) => (mendPost(post.id, () => p), close()),
  });
  const drop = useDo(() => ask("DELETE", `/posts/${post.id}`), {
    done: () => {
      mendPost(post.id, () => null);
      toast(say("حُذف", "Deleted"));
      if (path.startsWith("/post/")) go("/", { replace: true });
      else close();
    },
  });
  const block = useDo(() => ask("PUT", `/people/${post.author?.id}/block`), {
    done: () => {
      stale("/");
      toast(say("لن يرى أحدكما الآخر مرة أخرى", "Blocked. You won't see each other again."));
      close();
    },
  });
  const settles = post.kind === "team" || post.kind === "lost" || post.kind === "found" || post.kind === "question";
  return (
    <div className="acts">
      <button type="button" onClick={() => (close(), void share(`/post/${post.id}`, post.words.slice(0, 80)))}>
        <Icon name="link-simple" />
        {say("نسخ الرابط", "Copy link")}
      </button>
      {post.mine && (
        <>
          {settles && (
            <button type="button" onClick={() => settle.mutate(!post.settled)}>
              <Icon name={post.settled ? "arrow-clockwise" : "check"} />
              {post.settled ? say("إعادة فتحه", "Reopen") : say("تم الحل", "Mark as resolved")}
            </button>
          )}
          <button type="button" onClick={() => then("edit")}>
            <Icon name="pencil-simple" />
            {say("تعديل", "Edit")}
          </button>
          <button
            type="button"
            className="bad"
            onClick={() => confirm(say("هل تحذفه نهائيًا؟", "Delete permanently?")) && drop.mutate()}
          >
            <Icon name="trash" />
            {say("حذف", "Delete")}
          </button>
        </>
      )}
      {!post.mine && (
        <button type="button" onClick={() => then("report")}>
          <Icon name="flag" />
          <Line title={say("إبلاغ", "Report")}>{say("المشرفون وحدهم يرون البلاغ", "Only moderators will see your report")}</Line>
        </button>
      )}
      {!post.mine && post.author && post.author.id !== me && (
        <button
          type="button"
          className="bad"
          onClick={() => confirm(say(`هل تحظر ${post.author?.name}؟`, `Block ${post.author?.name}?`)) && block.mutate()}
        >
          <Icon name="prohibit" />
          <Line title={say(`حظر ${post.author.name}`, `Block ${post.author.name}`)}>
            {say("لن يرى أحدكما الآخر في أي مكان هنا", "You won't see each other on Sutna")}
          </Line>
        </button>
      )}
    </div>
  );
}

const Line = ({ title, children }: { title: string; children: ReactNode }) => (
  <span>
    {title}
    <small>{children}</small>
  </span>
);
