import type { CheerKind, Post } from "@sutna/core/types";
import { useRef, useState } from "react";
import { ask, mendPost, useDo } from "../lib/api.ts";
import { number, say } from "../lib/say.ts";
import { Icon, type IconName } from "../ui/icon.tsx";

export const CHEERS: Record<CheerKind, { icon: IconName; ar: string; en: string }> = {
  like: { icon: "thumbs-up", ar: "إعجاب", en: "Like" },
  love: { icon: "heart", ar: "أحببته", en: "Love" },
  bravo: { icon: "hands-clapping", ar: "أحسنت", en: "Bravo" },
  laugh: { icon: "smiley", ar: "طريف", en: "Funny" },
  idea: { icon: "lightbulb", ar: "مفيد", en: "Helpful" },
  sad: { icon: "smiley-sad", ar: "مؤثر", en: "Sad" },
};
const ORDER: CheerKind[] = ["love", "like", "bravo", "laugh", "idea", "sad"];

export const CheerMark = ({ kind }: { kind: CheerKind }) => (
  <span className={`mark ${kind}`}>
    <Icon name={CHEERS[kind].icon} full />
  </span>
);

const change = (p: Post, to: CheerKind | null): Post => {
  const kinds = new Set(p.kinds);
  if (to) kinds.add(to);
  return { ...p, my_cheer: to, cheers: p.cheers + (to ? 1 : 0) - (p.my_cheer ? 1 : 0), kinds: [...kinds] };
};

/** One touch gives a heart. Holding it, resting the pointer on it, or the up arrow offers the six ways. */
export function Cheer({ post }: { post: Post }) {
  const [open, setOpen] = useState(false);
  // The mark jumps when it is given, and not each time the page is opened.
  const [just, setJust] = useState(false);
  const timer = useRef(0);
  const held = useRef(false);
  const before = useRef(post);
  const cheer = useDo(
    (to: CheerKind | null) => ask(to ? "PUT" : "DELETE", `/posts/${post.id}/cheer`, to ? { kind: to } : undefined),
    {
      undo: () => mendPost(post.id, () => before.current),
    },
  );
  const give = (to: CheerKind | null) => {
    setOpen(false);
    setJust(to !== null);
    before.current = post;
    mendPost(post.id, (p) => change(p, to));
    cheer.mutate(to);
  };
  const soon = (after: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      held.current = true;
      setOpen(true);
    }, after);
  };
  const mine = post.my_cheer;
  const label = mine ? CHEERS[mine] : CHEERS.love;

  return (
    <div
      className="cheer"
      onPointerEnter={(e) => e.pointerType === "mouse" && soon(450)}
      onPointerLeave={(e) => {
        clearTimeout(timer.current);
        if (e.pointerType === "mouse") setOpen(false);
      }}
    >
      {open && (
        <div className="ways" role="menu" tabIndex={-1} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          {ORDER.map((kind, i) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={mine === kind}
              key={kind}
              // The keyboard goes where the ways have opened.
              ref={(el) => {
                if (el && i === 0 && document.activeElement?.closest(".cheer")) el.focus();
              }}
              onClick={() => give(kind)}
              onKeyDown={(e) => {
                const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                const to = (i + (document.documentElement.dir === "rtl" ? -step : step) + ORDER.length) % ORDER.length;
                (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
              }}
            >
              <CheerMark kind={kind} />
              <span>{say(CHEERS[kind].ar, CHEERS[kind].en)}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={mine ? `act given ${mine}${just ? " just" : ""}` : "act"}
        aria-pressed={mine !== null}
        aria-label={[say(label.ar, label.en), post.cheers > 0 && number(post.cheers)].filter(Boolean).join(" ")}
        aria-haspopup="menu"
        onPointerDown={(e) => {
          held.current = false;
          if (e.pointerType !== "mouse") soon(320);
        }}
        onPointerUp={() => clearTimeout(timer.current)}
        onPointerCancel={() => clearTimeout(timer.current)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          clearTimeout(timer.current);
          if (held.current && open) return;
          give(mine ? null : "love");
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Icon name={label.icon} full={mine !== null} />
        {post.cheers > 0 && <span>{number(post.cheers)}</span>}
      </button>
    </div>
  );
}
