import type { Day } from "@sutna/core/types";
import { Link } from "wouter";
import { useAsk } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { EventCard } from "./event.tsx";

/** What is on today and tomorrow, beside the page on a wide screen. */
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

/** The same between two posts on a phone, and a picture from this day in another year. */
export function DayCard() {
  const { data } = useAsk<Day>("/day");
  const [event] = data?.events ?? [];
  const [before] = data?.before ?? [];
  if (!event && !before) return null;
  const years = before ? new Date().getFullYear() - Number(before.taken_on.slice(0, 4)) : 0;
  return (
    <section className="day-card" aria-label={say("اليوم في الجامعة", "Today on campus")}>
      {event && (
        <>
          <h2>{say("قريبًا في الجامعة", "Coming up on campus")}</h2>
          <EventCard of={event} />
        </>
      )}
      {before && (
        <Link href={`/memories/${before.class_of}`} className="on-this-day">
          <Photo of={before.picture} ratio="1" sizes="80px" />
          <span className="grow">
            <strong>
              {years === 1
                ? say("في مثل هذا اليوم من العام الماضي", "On this day last year")
                : say(`في مثل هذا اليوم منذ ${years} سنوات`, `On this day ${years} years ago`)}
            </strong>
            <span className="dim small" dir="auto">
              {before.words}
            </span>
          </span>
          <Icon name="caret-right" />
        </Link>
      )}
    </section>
  );
}
