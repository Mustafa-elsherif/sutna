import type { Day, Hours } from "@sutna/core/types";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { useAsk } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { clock, dayNumber, monthOnly, weekday } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Shape } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { EventCard } from "./event.tsx";

const yearsAgo = (day: string): string => {
  const years = new Date().getFullYear() - Number(day.slice(0, 4));
  return years === 1
    ? say("منذ عام", "A year ago")
    : years === 2
      ? say("منذ عامين", "Two years ago")
      : say(`منذ ${years} سنوات`, `${years} years ago`);
};

/** What today is like at the university, before what anyone says about it. */
export function DayStrip() {
  const { data } = useAsk<Day>("/day");
  const rides = data ? data.rides.to + data.rides.from : 0;
  return (
    <section className="strip" aria-label={say("اليوم في الجامعة", "Today on campus")}>
      <Ring to="/campus" title={say("اليوم", "Today")} note={monthOnly(new Date())} quiet>
        <span className="ring-day">
          <small>{weekday(new Date()).slice(0, say("ar", "en") === "en" ? 3 : undefined)}</small>
          {dayNumber(new Date())}
        </span>
      </Ring>
      {data?.hours.map((h) => (
        <Ring
          key={h.id}
          to={h.mine ? "/campus/hours" : `/people/${h.owner.id}`}
          title={h.mine ? say("ساعاتك المكتبية", "Office hours") : h.owner.name}
          note={soon(turnOf(h))}
        >
          {h.mine ? <Icon name="clock" full /> : <Avatar of={h.owner} size={60} />}
        </Ring>
      ))}
      {data?.events.map((e) => (
        <Ring key={e.id} to={`/events/${e.id}`} title={e.title} note={soon(e.starts_at)} tint={e.tint}>
          {e.cover ? (
            <Photo of={e.cover} ratio="1" sizes="80px" eager />
          ) : (
            <Shape of={e.tint === "coral" ? "s" : e.tint === "teal" ? "t" : "u"} tint="#fff" />
          )}
        </Ring>
      ))}
      {data?.letters.map((l) => (
        <Ring key={l.id} to={`/letters/${l.id}`} title={l.title} note={say("فُتحت رسالة", "Letter opened")} tint={l.tint}>
          <Icon name="envelope-simple-open" full />
        </Ring>
      ))}
      {rides > 0 && (
        <Ring to="/campus/rides" title={say("مشاوير", "Rides")} note={say(`${rides} متاحة`, `${rides} available`)} tint="teal">
          <Icon name="car-profile" full />
        </Ring>
      )}
      {data?.before.map((m) => (
        <Ring key={m.id} to={`/memories/${m.class_of}`} title={m.words || say("ذكرى", "Memory")} note={yearsAgo(m.taken_on)}>
          <Photo of={m.picture} ratio="1" sizes="80px" />
        </Ring>
      ))}
    </section>
  );
}

/** One thing of today, in a ring of the university's three colours. */
function Ring({
  to,
  title,
  note,
  tint = "purple",
  quiet = false,
  children,
}: {
  to: string;
  title: string;
  note: string;
  tint?: string;
  quiet?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={to} className={quiet ? "ring quiet-ring" : "ring"}>
      <span className="ring-line">
        <span className={`ring-in ${tint}`}>{children}</span>
      </span>
      <strong dir="auto">{title}</strong>
      <span className="dim">{note}</span>
    </Link>
  );
}

/** The hour of what is today, and the day of what is not: there is room for one of them. */
const soon = (at: string): string =>
  new Date(at).toDateString() === new Date().toDateString() ? clock(at) : say("غدًا", "Tomorrow");

/** When the turn that I hold begins, or the hours themselves when they are mine. */
const turnOf = (h: Hours): string => (h.my_turn === null ? undefined : h.turns[h.my_turn]?.at) ?? h.starts_at;

/** The same, as a list beside the page on a wide screen. */
export function DaySide() {
  const { data } = useAsk<Day>("/day");
  if (!data || data.events.length === 0) return null;
  return (
    <section className="card">
      <h2 className="card-title">{say("اليوم وغدًا", "Today and tomorrow")}</h2>
      {data.events.slice(0, 3).map((e) => (
        <EventCard of={{ ...e, cover: null }} key={e.id} />
      ))}
    </section>
  );
}
