import type { Post, PostKind } from "@sutna/core/types";
import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, mendPost, stale, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { brief, className, programName, schoolName } from "../lib/places.ts";
import { CHEERED, many, number, say, VOTES } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { ago, dayMonth } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Words } from "../ui/words.tsx";
import { Cheer, CheerMark } from "./cheer.tsx";
import { Composer } from "./composer.tsx";
import { ReportSheet } from "./report.tsx";
import { SendSheet } from "./send.tsx";
import { Gallery } from "./viewer.tsx";

export const KINDS: Record<PostKind, { icon: IconName; ar: string; en: string; tint: string }> = {
  post: { icon: "note-pencil", ar: "منشور", en: "Post", tint: "" },
  question: { icon: "question", ar: "سؤال", en: "Question", tint: "purple" },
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

export function PostCard({ post, whole = false, pinned = false }: { post: Post; whole?: boolean; pinned?: boolean }) {
  const [menu, setMenu] = useState(false);
  const [sending, setSending] = useState(false);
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
      aria-label={`${kind[say("ar", "en") as "ar" | "en"]}: ${post.author.name}`}
    >
      <header className="post-head">
        <Link href={`/people/${post.author.id}`} tabIndex={-1} aria-hidden>
          <Avatar of={post.author} size={44} />
        </Link>
        <div className="grow">
          <div className="post-by">
            <Link href={`/people/${post.author.id}`} className="strong">
              <bdi>{post.author.name}</bdi>
            </Link>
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
            {!post.room && <span className="post-about">{brief(post.author)}</span>}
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
        {pinned && post.pinned && (
          <span className="pinned dim" title={say("مثبّت", "Pinned")}>
            <Icon name="push-pin" full label={say("مثبّت", "Pinned")} />
          </span>
        )}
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
        <button type="button" className="act" aria-label={say("إرسال", "Share")} onClick={() => setSending(true)}>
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
      {sending && <SendSheet post={post} onClose={() => setSending(false)} />}
    </article>
  );
}

/** What was written, and what belongs to it. Under the pictures when there are any. */
const Said = ({ post, whole }: { post: Post; whole: boolean }) => (
  <>
    {post.words && <Words of={post.words} clamp={!whole} />}
    {post.poll && <PollBox post={post} />}
  </>
);

function Band({ post }: { post: Post }) {
  if (post.kind === "post") return null;
  const { icon, ar, en, tint } = KINDS[post.kind];
  return (
    <div className="chips band">
      <span className={`chip ${tint}`}>
        <Icon name={icon} full />
        {say(ar, en)}
      </span>
      {post.kind === "question" && post.answer && (
        <span className="chip teal">
          <Icon name="check" />
          {say("أُجيب عنه", "Answered")}
        </span>
      )}
    </div>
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
  if (then === "report") return <ReportSheet kind="post" target={post.id} who={post.author} onClose={onClose} />;
  return (
    <Sheet title={say("خيارات", "Options")} onClose={onClose} narrow>
      <PostActs post={post} me={me.id} then={setThen} />
    </Sheet>
  );
}

function PostActs({ post, me, then }: { post: Post; me: string; then: (what: "edit" | "report") => void }) {
  const close = useClose();
  const [path, go] = useLocation();
  const change = useDo((to: { closed?: boolean; pinned?: boolean }) => ask<Post>("PATCH", `/posts/${post.id}`, to), {
    done: (p) => {
      mendPost(post.id, () => p);
      stale(`/people/${me}`);
      close();
    },
  });
  const mute = useDo(() => ask("PUT", `/people/${post.author.id}/mute`), {
    done: () => {
      stale("/feed", "/stories", `/people/${post.author.id}`);
      toast(say("لن ترى منشوراته في الرئيسية، ولن يعرف", "You won't see their posts in your feed. They won't know."));
      close();
    },
  });
  const drop = useDo(() => ask("DELETE", `/posts/${post.id}`), {
    done: () => {
      mendPost(post.id, () => null);
      toast(say("حُذف", "Deleted"));
      if (path.startsWith("/post/")) go("/", { replace: true });
      else close();
    },
  });
  const block = useDo(() => ask("PUT", `/people/${post.author.id}/block`), {
    done: () => {
      stale("/");
      toast(say("لن يرى أحدكما الآخر مرة أخرى", "Blocked. You won't see each other again."));
      close();
    },
  });
  return (
    <div className="acts">
      <button type="button" onClick={() => (close(), void share(`/post/${post.id}`, post.words.slice(0, 80)))}>
        <Icon name="link-simple" />
        {say("نسخ الرابط", "Copy link")}
      </button>
      {post.mine && (
        <>
          {!post.room && (
            <button type="button" onClick={() => change.mutate({ pinned: !post.pinned })}>
              <Icon name="push-pin" full={post.pinned} />
              {post.pinned ? say("إلغاء التثبيت", "Unpin from profile") : say("تثبيت في صفحتي", "Pin to profile")}
            </button>
          )}
          <button type="button" onClick={() => change.mutate({ closed: !post.closed })}>
            <Icon name="chat-circle" />
            {post.closed ? say("فتح التعليقات", "Turn on comments") : say("إغلاق التعليقات", "Turn off comments")}
          </button>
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
      {!post.mine && (
        <button type="button" onClick={() => mute.mutate()}>
          <Icon name="bell-slash" />
          <Line title={say(`كتم ${post.author.name}`, `Mute ${post.author.name}`)}>
            {say(
              "تختفي منشوراته وقصصه من الرئيسية، ولا يُخطَر بذلك",
              "Hide their posts and stories from your feed. They won't be told.",
            )}
          </Line>
        </button>
      )}
      {!post.mine && (
        <button
          type="button"
          className="bad"
          onClick={() => confirm(say(`هل تحظر ${post.author.name}؟`, `Block ${post.author.name}?`)) && block.mutate()}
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
