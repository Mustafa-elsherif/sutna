import { useEffect, useRef, useState } from "react";
import { listenForTrouble } from "../lib/api.ts";

interface Note {
  words: string;
  act?: { label: string; run: () => void };
  at: number;
}
let show: (n: Note) => void = () => {};
/** Say something small at the bottom of the page, for a few seconds. */
export const toast = (words: string, act?: Note["act"]): void => show({ words, act, at: Date.now() });

export function Toasts() {
  const [note, setNote] = useState<Note | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    show = setNote;
    listenForTrouble((words) => toast(words));
  }, []);
  useEffect(() => {
    if (!note) return;
    // As a popover it stands above a window that is open.
    box.current?.showPopover?.();
    const gone = setTimeout(() => setNote(null), note.act ? 7000 : 4500);
    return () => clearTimeout(gone);
  }, [note]);
  return (
    <div role="status" aria-live="polite">
      {note && (
        <div className="toast" key={note.at} ref={box} popover="manual">
          <span>{note.words}</span>
          {note.act && (
            <button
              type="button"
              onClick={() => {
                note.act?.run();
                setNote(null);
              }}
            >
              {note.act.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
