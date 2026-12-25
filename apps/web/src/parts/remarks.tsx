import type { Post, Remark } from "@sutna/core/types";
import { useRef, useState } from "react";
import { Link } from "wouter";
import { answers, ask, mendPost, useAsk, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { number, say } from "../lib/say.ts";
import { ago } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Spin, Trouble } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { Words } from "../ui/words.tsx";
import { Writer, type Writing } from "../ui/writer.tsx";
import { firstName } from "../lib/names.ts";
import { ReportSheet } from "./report.tsx";

export function Remarks({ post }: { post: Post }) {
  const me = useMe();
  const path = `/posts/${post.id}/remarks`;
  const { data, error, refetch } = useAsk<Remark[]>(path);
  const [to, setTo] = useState<Remark | null>(null);
  const [empty, setEmpty] = useState(true);
  const writer = useRef<Writing>(null);
  const put = (change: (all: Remark[]) => Remark[]) => answers.setQueryData<Remark[]>([path], (all = []) => change(all));
  const [words, setWords] = useState("");
  const held = useHeld(words, { long: true });

  const send = useDo(
    () => ask<Remark>("POST", path, { words: writer.current?.words(), ...(to ? { parent: to.parent ?? to.id } : {}) }),
    {
      done: (made) => {
        put((all) => [...all, made]);
        mendPost(post.id, (p) => ({ ...p, remarks: p.remarks + 1 }));
        writer.current?.clear();
        setEmpty(true);
        setWords("");
        setTo(null);
        requestAnimationFrame(() =>
          document.querySelector(`#r-${made.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
        );
      },
    },
  );

  if (error) return <Trouble of={error} again={() => void refetch()} />;
  if (!data) return <Spin />;
  const first = data.filter((r) => !r.parent);
  // The answer that was chosen comes before the others.
  first.sort((a, b) => Number(b.id === post.answer) - Number(a.id === post.answer));

  return (
    <>
      <section className="remarks" aria-label={say("التعليقات", "Comments")}>
        {data.length === 0 && (
          <p className="dim quiet">
            {post.kind === "question"
              ? say("لا توجد إجابات بعد. هل تعرف الإجابة؟", "No answers yet. Be the first to help.")
              : say("لا توجد تعليقات بعد. كن أول المعلّقين.", "No comments yet. Be the first.")}
          </p>
        )}
        {first.map((r) => (
          <div key={r.id} className="thread">
            <One remark={r} post={post} put={put} reply={() => (setTo(r), writer.current?.focus())} />
            {data
              .filter((x) => x.parent === r.id)
              .map((x) => (
                <One key={x.id} remark={x} post={post} put={put} reply={() => (setTo(x), writer.current?.focus())} />
              ))}
          </div>
        ))}
      </section>
      {post.closed && !post.mine ? (
        <p className="tip closed">
          <Icon name="lock-simple" />
          {say("التعليقات غير متاحة لك على هذا المنشور.", "Comments are limited on this post.")}
        </p>
      ) : (
        <form
          className="remark-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!empty && held.ok) send.mutate();
          }}
        >
          {to && (
            <p className="dim small row">
              <span className="grow">
                {say("رد على ", "Replying to ")}
                <bdi className="strong">{firstName(to.author.name)}</bdi>
              </span>
              <button
                type="button"
                className="round little"
                onClick={() => setTo(null)}
                aria-label={say("إلغاء الرد", "Cancel reply")}
              >
                <Icon name="x" />
              </button>
            </p>
          )}
          <Held of={held} />
          <div className="row">
            <Avatar of={me} size={36} />
            <Writer
              ref={writer}
              id="remark"
              className="input"
              rows={1}
              maxLength={2000}
              placeholder={
                post.kind === "question" ? say("اكتب إجابتك", "Write your answer") : say("اكتب تعليقًا", "Write a comment")
              }
              aria-label={say("تعليق", "Comment")}
              onWrite={(w) => (setEmpty(!w.trim()), setWords(w))}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  matchMedia("(pointer: fine)").matches &&
                  !document.querySelector(".picks")
                ) {
                  e.preventDefault();
                  if (!empty && held.ok) send.mutate();
                }
              }}
            />
            <button
              type="submit"
              className="round send"
              disabled={empty || !held.ok || send.isPending}
              aria-label={say("إرسال", "Send")}
            >
              <Icon name="paper-plane-tilt" full />
            </button>
          </div>
        </form>
      )}
    </>
  );
}

function One({
  remark: r,
  post,
  put,
  reply,
}: {
  remark: Remark;
  post: Post;
  put: (change: (all: Remark[]) => Remark[]) => void;
  reply: () => void;
}) {
  const [menu, setMenu] = useState<"acts" | "report" | null>(null);
  const mend = (change: Partial<Remark>) => put((all) => all.map((x) => (x.id === r.id ? { ...x, ...change } : x)));
  const cheer = useDo((on: boolean) => ask(on ? "PUT" : "DELETE", `/remarks/${r.id}/cheer`), {
    undo: () => mend({ cheered: r.cheered, cheers: r.cheers }),
  });
  const chosen = post.answer === r.id;
  return (
    <div id={`r-${r.id}`} className={`remark${r.parent ? " under" : ""}${chosen ? " chosen-one" : ""}`}>
      <Link href={`/people/${r.author.id}`} aria-hidden tabIndex={-1}>
        <Avatar of={r.author} size={r.parent ? 30 : 36} />
      </Link>
      <div className="grow">
        <div className="bubble">
          <div className="row">
            <span className="grow">
              <Link href={`/people/${r.author.id}`} className="strong">
                <bdi>{r.author.name}</bdi>
              </Link>
              {post.author.id === r.author.id && <span className="chip purple writer-mark">{say("صاحب المنشور", "Author")}</span>}
            </span>
            {chosen && (
              <span className="chip teal">
                <Icon name="check" />
                {say("الحل", "Accepted answer")}
              </span>
            )}
          </div>
          <Words of={r.words} />
        </div>
        <div className="remark-acts dim">
          <span>
            {ago(r.at)}
            {r.changed && ` · ${say("مُعدَّل", "edited")}`}
          </span>
          <button
            type="button"
            className={r.cheered ? "given" : ""}
            aria-pressed={r.cheered}
            onClick={() => {
              mend({ cheered: !r.cheered, cheers: r.cheers + (r.cheered ? -1 : 1) });
              cheer.mutate(!r.cheered);
            }}
          >
            <Icon name="heart" full={r.cheered} />
            {r.cheers > 0 ? number(r.cheers) : say("إعجاب", "Like")}
          </button>
          <button type="button" onClick={reply}>
            {say("رد", "Reply")}
          </button>
          <button type="button" onClick={() => setMenu("acts")} aria-label={say("خيارات", "Options")}>
            <Icon name="dots-three" />
          </button>
        </div>
      </div>
      {menu === "acts" && (
        <Sheet title={say("خيارات", "Options")} onClose={() => setMenu(null)} narrow>
          <RemarkActs remark={r} post={post} put={put} report={() => setMenu("report")} />
        </Sheet>
      )}
      {menu === "report" && <ReportSheet kind="remark" target={r.id} who={r.author} onClose={() => setMenu(null)} />}
    </div>
  );
}

function RemarkActs({
  remark: r,
  post,
  put,
  report,
}: {
  remark: Remark;
  post: Post;
  put: (change: (all: Remark[]) => Remark[]) => void;
  report: () => void;
}) {
  const close = useClose();
  const drop = useDo(() => ask("DELETE", `/remarks/${r.id}`), {
    done: () => {
      put((all) => {
        const kept = all.filter((x) => x.id !== r.id && x.parent !== r.id);
        mendPost(post.id, (p) => ({ ...p, remarks: Math.max(0, p.remarks - (all.length - kept.length)) }));
        return kept;
      });
      close();
    },
  });
  const choose = useDo((remark: string | null) => ask("PUT", `/posts/${post.id}/answer`, { remark }), {
    done: (_, remark) => {
      mendPost(post.id, (p) => ({ ...p, answer: remark }));
      close();
    },
  });
  return (
    <div className="acts">
      {post.kind === "question" && post.mine && !r.parent && (
        <button type="button" onClick={() => choose.mutate(post.answer === r.id ? null : r.id)}>
          <Icon name="check" />
          {post.answer === r.id ? say("ليست هي الإجابة", "Unmark as answer") : say("هذه هي الإجابة", "Mark as answer")}
        </button>
      )}
      <button type="button" onClick={() => void navigator.clipboard.writeText(r.words).then(close, close)}>
        <Icon name="copy" />
        {say("نسخ النص", "Copy text")}
      </button>
      {!r.mine && (
        <button type="button" onClick={report}>
          <Icon name="flag" />
          {say("إبلاغ", "Report")}
        </button>
      )}
      {(r.mine || post.mine) && (
        <button type="button" className="bad" onClick={() => drop.mutate()}>
          <Icon name="trash" />
          {r.mine ? say("حذف", "Delete") : say("إزالته من منشوري", "Remove from my post")}
        </button>
      )}
    </div>
  );
}
