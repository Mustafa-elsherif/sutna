import type { ReactNode } from "react";
import { useEffect } from "react";
import { say } from "../lib/say.ts";
import { Icon } from "./icon.tsx";

/** Goes back to where one was, or home when the page was opened from outside. */
export const back = (): void => {
  if (history.length > 1 && sessionStorage.getItem("sutna.moved")) history.back();
  else location.assign(__DEMO__ ? "#/" : "/");
};

/** The head of a page that is not one of the five: the way back, its name, and what can be done. */
export function Top({ title, end, home = false }: { title: string; end?: ReactNode; home?: boolean }) {
  useEffect(() => {
    document.title = `${title} · Sutna`;
    return () => {
      document.title = "Sutna · صوتنا";
    };
  }, [title]);
  return (
    <header className="top">
      {!home && (
        <button type="button" className="round" onClick={back} aria-label={say("رجوع", "Back")}>
          <Icon name="arrow-left" />
        </button>
      )}
      <h1 className="grow" dir="auto">
        {title}
      </h1>
      {end}
    </header>
  );
}
