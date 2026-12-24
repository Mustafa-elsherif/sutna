import type { Picture } from "@sutna/core/types";
import { useEffect, useRef, useState } from "react";
import { number, say } from "../lib/say.ts";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";

/** The pictures of a post, large, one beside the other. */
export function Viewer({ of, from, onClose, caption }: { of: Picture[]; from: number; onClose: () => void; caption?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(from);
  useEffect(() => {
    box.current?.showModal();
    line.current?.children[from]?.scrollIntoView({ behavior: "instant", inline: "center" });
  }, [from]);
  const go = (to: number) => line.current?.children[to]?.scrollIntoView({ behavior: "smooth", inline: "center" });
  const rtl = document.documentElement.dir === "rtl";
  return (
    <dialog
      ref={box}
      className="viewer"
      aria-label={say("الصور", "Pictures")}
      onCancel={onClose}
      onClose={onClose}
      onKeyDown={(e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (step) go(at + (rtl ? -step : step));
      }}
    >
      <div
        className="viewer-line"
        ref={line}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAt(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
        }}
      >
        {of.map((p) => (
          // The dark around a picture closes it, as Esc and the button do.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
          <figure key={p.id} onClick={(e) => e.target === e.currentTarget && onClose()}>
            <Photo of={p} sizes="100vw" eager />
          </figure>
        ))}
      </div>
      <button type="button" className="round" onClick={onClose} aria-label={say("اقفل", "Close")}>
        <Icon name="x" />
      </button>
      {(of.length > 1 || caption || of[at]?.words) && (
        <p className="viewer-foot">
          {caption || of[at]?.words}
          {of.length > 1 && (
            <span className="dim">
              {number(at + 1)} / {number(of.length)}
            </span>
          )}
        </p>
      )}
    </dialog>
  );
}

export function Gallery({ of }: { of: Picture[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = of.slice(0, 4);
  return (
    <>
      <div className={`gallery n${shown.length}`}>
        {shown.map((p, i) => {
          // One picture keeps its own shape, within what a phone can show at once.
          const ratio = of.length === 1 ? String(Math.min(1.91, Math.max(0.8, p.width / p.height))) : undefined;
          return (
            <button
              type="button"
              key={p.id}
              onClick={() => setOpen(i)}
              aria-label={p.words || say("افتح الصورة", "Open the picture")}
            >
              <Photo
                of={p}
                ratio={ratio}
                sizes={of.length === 1 ? "(min-width: 720px) 620px, 100vw" : "(min-width: 720px) 310px, 50vw"}
              />
              {i === 3 && of.length > 4 && <span className="rest">+{number(of.length - 4)}</span>}
            </button>
          );
        })}
      </div>
      {open !== null && <Viewer of={of} from={open} onClose={() => setOpen(null)} />}
    </>
  );
}
