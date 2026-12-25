import type { CampusEvent } from "@sutna/core/types";
import { useState } from "react";
import { useAsk } from "../lib/api.ts";
import { group } from "../lib/group.ts";
import { say } from "../lib/say.ts";
import { daysAway, fullDate } from "../lib/time.ts";
import { EventCard } from "../parts/event.tsx";
import { Sections } from "../parts/sections.tsx";
import { Bones, Empty, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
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
