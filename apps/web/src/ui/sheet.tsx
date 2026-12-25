import { createContext, type ReactNode, use, useLayoutEffect, useRef } from "react";
import { say } from "../lib/say.ts";
import { Icon } from "./icon.tsx";

const Closing = createContext<() => void>(() => {});
/** Close the window one is in, the way its own button does. */
export const useClose = () => use(Closing);

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  narrow?: boolean;
  /** Ask before closing, when something would be lost. */
  keeps?: () => boolean;
  bare?: boolean;
}

/** A window over the page. The browser's own dialog keeps the keyboard inside it, closes it on Esc
 * and gives the focus back to where it was. */
export function Sheet({ title, onClose, children, foot, narrow, keeps, bare }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  // It is closed while it is still in the page, or the browser could not give the keyboard back.
  useLayoutEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    // The browser puts the keyboard on the first thing it finds. A window opened to write in says where.
    dialog?.querySelector<HTMLElement>("[data-first]")?.focus();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
      dialog?.close();
    };
  }, []);

  const close = () => {
    const dialog = box.current;
    if (!dialog || dialog.classList.contains("going")) return;
    if (keeps?.() && !confirm(say("هل تغلق النافذة وتترك ما كتبته؟", "Discard your changes?"))) return;
    dialog.classList.add("going");
    // The end of the animation, or a little later where there is none.
    const done = setTimeout(onClose, 260);
    dialog.querySelector(".sheet-in")?.addEventListener("animationend", () => (clearTimeout(done), onClose()), { once: true });
  };

  return (
    // The ground around a window closes it. Esc and the button do the same.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={box}
      className={narrow ? "sheet narrow" : "sheet"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
      onKeyDown={(e) => e.key === "Escape" && (e.preventDefault(), close())}
    >
      {/* A window is drawn again only when what is in it changes. */}
      {/* oxlint-disable-next-line react/jsx-no-constructed-context-values */}
      <Closing value={close}>
        <div className="sheet-in">
          {!bare && (
            <header className="sheet-head">
              <h2 className="grow">{title}</h2>
              <button type="button" className="round" onClick={close} aria-label={say("إغلاق", "Close")}>
                <Icon name="x" />
              </button>
            </header>
          )}
          {bare ? children : <div className="sheet-body">{children}</div>}
          {foot && <footer className="sheet-foot">{foot}</footer>}
        </div>
      </Closing>
    </dialog>
  );
}
