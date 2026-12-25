import type { Day, Hours } from "@sutna/core/types";
import { Link } from "wouter";
import { useAsk } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { coming, dayNumber, monthOnly, weekday } from "../lib/time.ts";
import { Shape } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { EventCard, EventTile } from "./event.tsx";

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
      <Link href="/campus" className="tile today">
        <span className="shapes" aria-hidden>
          <Shape of="s" tint="#e98a70" />
          <Shape of="u" tint="#ffffff" />
          <Shape of="t" tint="#62bccb" />
        </span>
        <span className="tile-top">{weekday(new Date())}</span>
        <strong>
          <span className="number">{dayNumber(new Date())}</span>
          {monthOnly(new Date())}
        </strong>
      </Link>
      {data?.letters.map((l) => (
        <Link href={`/letters/${l.id}`} className={`tile ${l.tint}`} key={l.id}>
          <Icon name="envelope-simple-open" full />
          <span className="tile-top">{say("فُتحت رسالة", "A letter was opened")}</span>
          <strong dir="auto">{l.title}</strong>
        </Link>
      ))}
      {data?.hours.map((h) => (
        <HoursTile of={h} key={h.id} />
      ))}
      {data?.events.map((e) => (
        <EventTile of={e} key={e.id} />
      ))}
      {rides > 0 && (
        <Link href="/campus/rides" className="tile teal">
          <Icon name="car-profile" full />
          <span className="tile-top">{say("بها مقاعد شاغرة", "Seats available")}</span>
          <strong>
            {rides === 1
              ? say("مشوار واحد", "One ride")
              : rides === 2
                ? say("مشواران", "Two rides")
                : say(`${rides} مشاوير`, `${rides} rides`)}
          </strong>
        </Link>
      )}
      {data?.before.map((m) => (
        <Link href={`/memories/${m.class_of}`} className="tile" key={m.id}>
          <Photo of={m.picture} ratio="auto" sizes="160px" />
          <span className="tile-top">{yearsAgo(m.taken_on)}</span>
          <strong dir="auto">{m.words}</strong>
        </Link>
      ))}
    </section>
  );
}

/** A turn that I hold today or tomorrow, or how many hold one of mine. */
function HoursTile({ of: h }: { of: Hours }) {
  const taken = h.turns.filter((t) => t.taken).length;
  const at = (h.my_turn === null ? undefined : h.turns[h.my_turn]?.at) ?? h.starts_at;
  return (
    <Link href={h.mine ? "/campus/hours" : `/people/${h.owner.id}`} className="tile purple">
      <Icon name="clock" full />
      <span className="tile-top">{coming(at)}</span>
      <strong dir="auto">
        {h.mine
          ? say(`${taken} في ساعاتك المكتبية`, `${taken} in your office hours`)
          : say(`موعدك مع ${h.owner.name}`, `Your booking with ${h.owner.name}`)}
      </strong>
    </Link>
  );
}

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
