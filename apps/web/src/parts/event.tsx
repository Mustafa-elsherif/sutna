import type { CampusEvent } from "@sutna/core/types";
import { Link } from "wouter";
import { many, say, SEATS } from "../lib/say.ts";
import { clock, coming, dayNumber, shortDay, shortMonth } from "../lib/time.ts";
import { Faces } from "../ui/avatar.tsx";
import { Shape } from "../ui/bits.tsx";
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

export const seatsLeft = (e: CampusEvent): number | null => (e.seats === null ? null : Math.max(0, e.seats - e.going));

export function EventState({ of: e }: { of: CampusEvent }) {
  const left = seatsLeft(e);
  if (e.off) return <span className="chip coral">{say("أُلغيت", "Cancelled")}</span>;
  if (e.my_state === "going") {
    return (
      <span className="chip teal">
        <Icon name="check" />
        {say("سأحضر", "Going")}
      </span>
    );
  }
  if (e.my_state === "waiting") return <span className="chip">{say("في الانتظار", "Waiting")}</span>;
  if (e.my_state === "maybe") return <span className="chip">{say("ربما", "Maybe")}</span>;
  if (left === 0) return <span className="chip">{say("اكتملت", "Full")}</span>;
  if (left !== null && left <= 15)
    return <span className="chip coral">{say(`متبقٍ ${many(left, SEATS)}`, `${many(left, SEATS)} left`)}</span>;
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

/** An event as a tall tile, for the row that tells what today is like. */
export function EventTile({ of: e }: { of: CampusEvent }) {
  return (
    <Link href={`/events/${e.id}`} className={`tile ${e.tint}`}>
      {e.cover ? (
        <Photo of={e.cover} ratio="auto" sizes="160px" eager />
      ) : (
        <Shape of={e.tint === "coral" ? "s" : e.tint === "teal" ? "t" : "u"} tint="rgb(255 255 255 / 0.18)" />
      )}
      <span className="tile-top">{coming(e.starts_at)}</span>
      <strong dir="auto">{e.title}</strong>
    </Link>
  );
}
