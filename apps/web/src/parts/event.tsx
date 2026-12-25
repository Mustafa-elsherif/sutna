import type { CampusEvent } from "@sutna/core/types";
import { Link } from "wouter";
import { say } from "../lib/say.ts";
import { clock, dayNumber, shortDay, shortMonth } from "../lib/time.ts";
import { Faces } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";

/** The day as it stands on a wall calendar. */
export function DayBlock({ at, tint }: { at: string; tint: string }) {
  return (
    <span className={`day-block ${tint}`} aria-hidden>
      <span>{shortDay(at)}</span>
      <strong>{dayNumber(at)}</strong>
      <span>{shortMonth(at)}</span>
    </span>
  );
}

export function EventState({ of: e }: { of: CampusEvent }) {
  if (e.off) return <span className="chip coral">{say("أُلغيت", "Cancelled")}</span>;
  if (e.my_state === "going") {
    return (
      <span className="chip teal">
        <Icon name="check" />
        {say("سأحضر", "Going")}
      </span>
    );
  }
  if (e.my_state === "interested") return <span className="chip">{say("مهتم", "Interested")}</span>;
  return null;
}

export function EventCard({ of: e }: { of: CampusEvent }) {
  return (
    <Link href={`/events/${e.id}`} className="event-card">
      <DayBlock at={e.starts_at} tint={e.tint} />
      <span className="grow">
        <strong dir="auto">{e.title}</strong>
        <span className="dim small">
          {clock(e.starts_at)} · <bdi>{e.place}</bdi>
        </span>
        <span className="row event-foot">
          {e.faces.length > 0 && <Faces of={e.faces.slice(0, 4)} size={24} />}
          {e.going > 0 && <span className="dim small">{say(`${e.going} سيحضرون`, `${e.going} going`)}</span>}
          <EventState of={e} />
        </span>
      </span>
      {e.cover && <Photo of={e.cover} ratio="1" sizes="96px" />}
    </Link>
  );
}
