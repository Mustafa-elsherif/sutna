import { Link, useLocation } from "wouter";
import { say } from "../lib/say.ts";

/** Groups, events and class books stand under one button on a phone. On a wide screen each has its
 * own place in the rail, and this row is not shown. */
export function Sections() {
  const [path] = useLocation();
  const ALL: [string, string, string][] = [
    ["/rooms", "المجموعات", "Groups"],
    ["/events", "الفعاليات", "Events"],
    ["/memories", "كتب الدفعات", "Class books"],
  ];
  return (
    <nav className="tabs sections" aria-label={say("المجتمع", "Community")}>
      {ALL.map(([to, ar, en]) => (
        <Link key={to} href={to} aria-current={path.startsWith(to) ? "page" : undefined} replace>
          {say(ar, en)}
        </Link>
      ))}
    </nav>
  );
}
