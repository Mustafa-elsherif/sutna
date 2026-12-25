import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { say } from "../lib/say.ts";

/** A mention, an address, or a tag. Everything else is only text, and is never read as HTML. */
const PIECE =
  /@\[([^\]\n]{1,100})\]\(([0-9a-f-]{36})\)|(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!؟?)\]}،])|(?<![\p{L}\p{N}_/#&])#([\p{L}\p{N}_]{2,50})/gu;

function pieces(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of line.matchAll(PIECE)) {
    if (m.index > at) out.push(line.slice(at, m.index));
    const [whole, name, person, url, tag] = m;
    const key = m.index;
    if (person) {
      out.push(
        <Link key={key} href={`/people/${person}`} className="at">
          <bdi>@{name}</bdi>
        </Link>,
      );
    } else if (url) {
      // A link says where it goes, whole host first. It leaves without telling where it came from.
      out.push(
        <a key={key} href={url} className="at ltr" target="_blank" rel="noopener noreferrer nofollow ugc">
          {url.replace(/^https?:\/\/(www\.)?/, "").replace(/(.{42}).+/, "$1…")}
        </a>,
      );
    } else {
      out.push(
        <Link key={key} href={`/tag/${encodeURIComponent(tag as string)}`} className="at">
          <bdi>#{tag}</bdi>
        </Link>,
      );
    }
    at = m.index + whole.length;
  }
  if (at < line.length) out.push(line.slice(at));
  return out;
}

/** The words as they read, on one line, where a link inside them would have no place. */
export const readable = (words: string): string =>
  words.replaceAll(/@\[([^\]\n]{1,100})\]\([0-9a-f-]{36}\)/g, "@$1").replaceAll(/\s+/g, " ");

/** What someone wrote. Each line finds its own direction, so Arabic and English sit well together. */
export function Words({ of, clamp = false }: { of: string; clamp?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"whole" | "cut" | "opened">("whole");
  useEffect(() => {
    const el = box.current;
    if (clamp && el && el.scrollHeight > el.clientHeight + 4) setState((s) => (s === "whole" ? "cut" : s));
  }, [clamp]);
  return (
    <>
      <div ref={box} className={clamp && state !== "opened" ? "words clamp" : "words"}>
        {of.split("\n").map((line, i) => (
          // Lines do not move: the text is replaced whole.
          // oxlint-disable-next-line react/no-array-index-key
          <Fragment key={i}>{line.trim() ? <p dir="auto">{pieces(line)}</p> : <br />}</Fragment>
        ))}
      </div>
      {state === "cut" && (
        <button type="button" className="more" onClick={() => setState("opened")}>
          {say("اقرأ البقية", "See more")}
        </button>
      )}
    </>
  );
}
