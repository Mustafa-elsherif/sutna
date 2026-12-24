import type { Card } from "@sutna/core/types";
import { type Ref, type TextareaHTMLAttributes, useImperativeHandle, useRef, useState } from "react";
import { useAskOn } from "../lib/api.ts";
import { about } from "../lib/places.ts";
import { Avatar } from "./avatar.tsx";

const TOKEN = /@\[([^\]\n]{1,100})\]\(([0-9a-f-]{36})\)/g;

export interface Writing {
  /** What was written, with each person who was picked marked by id. */
  words(): string;
  clear(): void;
  focus(): void;
}

/** A place to write, where @ and a few letters offer people. What is seen is only their name. */
export function Writer({
  first = "",
  onWrite,
  ref,
  ...rest
}: { first?: string; onWrite?: (words: string) => void; ref: Ref<Writing> } & Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "onChange"
>) {
  const box = useRef<HTMLTextAreaElement>(null);
  const known = useRef(new Map([...first.matchAll(TOKEN)].map((m) => [m[1] as string, m[2] as string])));
  const [text, setText] = useState(() => first.replaceAll(TOKEN, "@$1"));
  const [asked, setAsked] = useState("");
  const { data } = useAskOn<{ people: Card[] }>(asked ? `/search?only=people&q=${encodeURIComponent(asked)}` : null);

  useImperativeHandle(ref, () => ({
    words: () => {
      // The longest names first, so that "Mona Adel" is not taken for "Mona".
      const names = [...known.current].sort(([a], [b]) => b.length - a.length);
      return names.reduce((words, [name, id]) => words.replaceAll(`@${name}`, `@[${name}](${id})`), text).trim();
    },
    clear: () => {
      setText("");
      setAsked("");
    },
    focus: () => box.current?.focus(),
  }));

  const look = (el: HTMLTextAreaElement) => {
    const typed = /(?:^|\s)@([\p{L}\p{N}_-]{2,30})$/u.exec(el.value.slice(0, el.selectionStart));
    setAsked(typed?.[1] ?? "");
  };
  const pick = (c: Card) => {
    const el = box.current;
    if (!el) return;
    const at = el.selectionStart;
    const start = text.lastIndexOf("@", at - 1);
    known.current.set(c.name, c.id);
    const next = `${text.slice(0, start)}@${c.name} ${text.slice(at)}`;
    setText(next);
    setAsked("");
    onWrite?.(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionEnd = start + c.name.length + 2;
    });
  };
  const found = asked ? (data?.people ?? []).slice(0, 5) : [];

  return (
    <div className="writer">
      <textarea
        {...rest}
        ref={box}
        dir="auto"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onWrite?.(e.target.value);
          look(e.target);
        }}
        onSelect={(e) => look(e.currentTarget)}
      />
      {found.length > 0 && (
        <ul className="picks">
          {found.map((c) => (
            <li key={c.id}>
              {/* The keyboard stays in the text: the pointer goes down without taking it. */}
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => pick(c)}>
                <Avatar of={c} size={32} />
                <span className="grow">
                  <bdi className="strong">{c.name}</bdi>
                  <small className="dim">{about(c)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
