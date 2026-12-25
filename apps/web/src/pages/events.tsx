import type { CampusEvent, Day } from "@sutna/core/types";
import { useState } from "react";
import { Link } from "wouter";
import { useAsk } from "../lib/api.ts";
import { group } from "../lib/group.ts";
import { say } from "../lib/say.ts";
import { daysAway, fullDate } from "../lib/time.ts";
import { EventCard } from "../parts/event.tsx";
import { Sections } from "../parts/sections.tsx";
import { Bones, Empty, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { Radios } from "../ui/radios.tsx";
import { Top } from "../ui/top.tsx";
import { EventSheet } from "./event.tsx";

export function Events() {
  const [making, setMaking] = useState(false);
  const [when, setWhen] = useState<"coming" | "mine" | "past">("coming");
  const { data, error, refetch } = useAsk<CampusEvent[]>(`/events?when=${when}`);
  const days = group(data ?? [], (e) => new Date(e.starts_at).toDateString());
  const nameOf = (day: string): string => {
    const away = daysAway(day);
    return away === 0 ? say("اليوم", "Today") : away === 1 ? say("غدًا", "Tomorrow") : fullDate(day);
  };
  return (
    <>
      <Top
        home
        title={say("الفعاليات", "Events")}
        end={
          <button type="button" className="btn soft little" onClick={() => setMaking(true)}>
            <Icon name="plus" />
            {say("فعالية", "Event")}
          </button>
        }
      />
      <Sections />
      <Radios
        className="filter"
        label={say("اعرض", "Show")}
        value={when}
        set={setWhen}
        of={[
          { value: "coming", label: say("القادمة", "Upcoming") },
          { value: "mine", label: say("فعالياتي", "My events") },
          { value: "past", label: say("السابقة", "Past") },
        ]}
      />
      {error && <Trouble of={error} again={() => void refetch()} />}
      {!data && !error && <Bones />}
      {[...days].map(([day, events]) => (
        <section className="block" key={day}>
          <h2>{nameOf(day)}</h2>
          {events.map((e) => (
            <EventCard of={e} key={e.id} />
          ))}
        </section>
      ))}
      {data?.length === 0 && (
        <Empty
          shape="t"
          title={
            when === "mine"
              ? say("لم تنضم إلى أي فعالية بعد", "You haven't joined any events yet")
              : say("لا توجد فعاليات", "No events yet")
          }
        >
          {when === "coming" &&
            say("أخبر الجامعة بورشة أو مباراة أو جلسة مذاكرة.", "Tell campus about a workshop, a match or a study session.")}
        </Empty>
      )}
      {making && <EventSheet onClose={() => setMaking(false)} />}
    </>
  );
}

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
