import type { CampusEvent, Card, Room, Tint } from "@sutna/core/types";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { addToCalendar } from "../lib/calendar.ts";
import { number, say } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { clock, forInput, fromInput, fullDate } from "../lib/time.ts";
import { DayBlock, EventState } from "../parts/event.tsx";
import { PersonRow } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { Avatar } from "../ui/avatar.tsx";
import { Bones, Shape, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo, usePicture } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { back, Top } from "../ui/top.tsx";
import { Words } from "../ui/words.tsx";

export function EventPage({ id }: { id: string }) {
  const { data: e, error, refetch } = useAsk<CampusEvent>(`/events/${id}`);
  const [open, setOpen] = useState<"edit" | "guests" | "menu" | "report" | null>(null);
  const cover = usePicture(e?.cover?.id ?? null, "large");
  const again = () => stale("/events", "/day");
  const join = useDo((state: "going" | "interested") => ask("PUT", `/events/${id}/me`, { state }), { done: again });
  const leave = useDo(() => ask("DELETE", `/events/${id}/me`), { done: again });
  if (error) {
    return (
      <>
        <Top title={say("فعالية", "Event")} />
        <Trouble of={error} again={() => void refetch()} />
      </>
    );
  }
  if (!e) return <Bones />;
  const over = Date.parse(e.ends_at) < Date.now();
  return (
    <>
      <header className={`cover tall ${e.tint}`}>
        {cover ? (
          <img src={cover} alt={e.cover?.words} />
        ) : (
          <Shape of={e.tint === "coral" ? "s" : e.tint === "teal" ? "t" : "u"} tint="rgb(255 255 255 / 0.16)" />
        )}
        <button type="button" className="round glass" onClick={back} aria-label={say("رجوع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <span className="grow" />
        <button
          type="button"
          className="round glass"
          onClick={() => void share(`/events/${e.id}`, e.title)}
          aria-label={say("إرسال", "Share")}
        >
          <Icon name="share-network" />
        </button>
        <button type="button" className="round glass" onClick={() => setOpen("menu")} aria-label={say("خيارات", "Options")}>
          <Icon name="dots-three" />
        </button>
      </header>
      <section className="event-head">
        <DayBlock at={e.starts_at} tint={e.tint} />
        <div className="grow">
          <h1 dir="auto">{e.title}</h1>
          <EventState of={e} />
        </div>
      </section>
      <section className="block facts">
        <p className="row">
          <Icon name="clock" />
          <span>
            {fullDate(e.starts_at)}
            <span className="dim block">
              {clock(e.starts_at)} {say("حتى", "to")} {clock(e.ends_at)}
            </span>
          </span>
        </p>
        <p className="row">
          <Icon name="map-pin" />
          <span dir="auto">{e.place}</span>
        </p>
        <Link href={e.room ? `/rooms/${e.room.id}` : `/people/${e.host.id}`} className="row">
          <Avatar of={e.host} size={36} />
          <span>
            <bdi className="strong">{e.host.name}</bdi>
            {e.room && (
              <span className="dim block">
                <bdi>{e.room.name}</bdi>
              </span>
            )}
          </span>
        </Link>
      </section>

      {!e.off && !over && (
        <section className="event-acts">
          <button
            type="button"
            className={e.my_state === "going" ? "btn grow" : "btn main grow"}
            aria-pressed={e.my_state === "going"}
            onClick={() => (e.my_state === "going" ? leave.mutate() : join.mutate("going"))}
            disabled={join.isPending || leave.isPending}
          >
            <Icon name={e.my_state === "going" ? "check" : "hand-waving"} />
            {say("سأحضر", "Going")}
          </button>
          <button
            type="button"
            className="btn grow"
            aria-pressed={e.my_state === "interested"}
            onClick={() => (e.my_state === "interested" ? leave.mutate() : join.mutate("interested"))}
            disabled={join.isPending || leave.isPending}
          >
            <Icon name="star" full={e.my_state === "interested"} />
            {say("مهتم", "Interested")}
          </button>
          <button
            type="button"
            className="round"
            onClick={() => addToCalendar({ ...e, path: `/events/${e.id}` })}
            aria-label={say("إضافة إلى التقويم", "Add to calendar")}
          >
            <Icon name="calendar-plus" />
          </button>
        </section>
      )}
      {e.off && <p className="tip coral">{say("أُلغيت هذه الفعالية", "This event was cancelled")}</p>}
      {e.about && (
        <section className="block">
          <h2>{say("عنها", "About")}</h2>
          <Words of={e.about} />
        </section>
      )}
      {e.going > 0 && (
        <section className="block">
          <button type="button" className="row wide" onClick={() => setOpen("guests")}>
            <h2 className="grow">{say(`الحضور (${number(e.going)})`, `Going (${number(e.going)})`)}</h2>
            <span className="at">{say("عرض الكل", "See all")}</span>
          </button>
          {e.faces.slice(0, 3).map((c) => (
            <PersonRow of={c} key={c.id} />
          ))}
        </section>
      )}

      {open === "edit" && <EventSheet of={e} onClose={() => setOpen(null)} />}
      {open === "guests" && <GuestsSheet event={e} onClose={() => setOpen(null)} />}
      {open === "report" && <ReportSheet kind="event" target={e.id} onClose={() => setOpen(null)} />}
      {open === "menu" && (
        <Sheet title={say("خيارات", "Options")} onClose={() => setOpen(null)} narrow>
          <EventActs event={e} then={setOpen} />
        </Sheet>
      )}
    </>
  );
}

function EventActs({ event: e, then }: { event: CampusEvent; then: (what: "edit" | "report") => void }) {
  const close = useClose();
  const [, go] = useLocation();
  const off = useDo(() => ask("DELETE", `/events/${e.id}`), {
    done: () => {
      stale("/events", "/day");
      close();
    },
  });
  const talk = useDo(() => ask<{ id: string }>("POST", "/chats", { people: [e.host.id] }), {
    done: ({ id }) => go(`/messages/${id}`),
  });
  return (
    <div className="acts">
      {e.mine && !e.off ? (
        <>
          <button type="button" onClick={() => then("edit")}>
            <Icon name="pencil-simple" />
            {say("تعديل", "Edit")}
          </button>
          <button
            type="button"
            className="bad"
            onClick={() =>
              confirm(
                say(
                  "هل تُلغي الفعالية؟ سيصل الخبر إلى كل من ينوي الحضور.",
                  "Cancel this event? Everyone attending will be notified.",
                ),
              ) && off.mutate()
            }
          >
            <Icon name="prohibit" />
            {say("إلغاء الفعالية", "Cancel")}
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => talk.mutate()}>
            <Icon name="chat-circle-dots" />
            {say("اسأل المنظّم", "Contact host")}
          </button>
          <button type="button" onClick={() => then("report")}>
            <Icon name="flag" />
            {say("إبلاغ", "Report")}
          </button>
        </>
      )}
    </div>
  );
}

function GuestsSheet({ event: e, onClose }: { event: CampusEvent; onClose: () => void }) {
  const { data } = useAsk<(Card & { state: string })[]>(`/events/${e.id}/guests`);
  return (
    <Sheet title={say("الحضور", "Guests")} onClose={onClose}>
      {!data && <Spin />}
      {data?.map((g) => (
        <PersonRow
          of={g}
          key={g.id}
          end={g.state === "interested" && <span className="chip">{say("مهتم", "Interested")}</span>}
        />
      ))}
    </Sheet>
  );
}

export function EventSheet({ of, room, onClose }: { of?: CampusEvent; room?: Room; onClose: () => void }) {
  return (
    <Sheet title={of ? say("تعديل الفعالية", "Edit event") : say("فعالية جديدة", "New event")} onClose={onClose}>
      <EventForm of={of} room={room} />
    </Sheet>
  );
}

const inTwoDays = (hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  d.setHours(hour, 0, 0, 0);
  return forInput(d);
};

function EventForm({ of, room }: { of?: CampusEvent; room?: Room }) {
  const close = useClose();
  const [, go] = useLocation();
  const [title, setTitle] = useState(of?.title ?? "");
  const [about, setAbout] = useState(of?.about ?? "");
  const [place, setPlace] = useState(of?.place ?? "");
  const [from, setFrom] = useState(() => (of ? forInput(new Date(of.starts_at)) : inTwoDays(14)));
  const [to, setTo] = useState(() => (of ? forInput(new Date(of.ends_at)) : inTwoDays(16)));
  const [tint, setTint] = useState<Tint>(of?.tint ?? room?.tint ?? "coral");
  const cover = usePictures(of?.cover ? [of.cover] : [], 1);
  const picked = cover.pictures[0];
  const held = useHeld([title, place, about], { long: true });
  const backwards = Date.parse(to) <= Date.parse(from);
  const save = useDo(
    () => {
      const form = {
        title,
        about,
        place,
        starts_at: fromInput(from),
        ends_at: fromInput(to),
        cover: picked?.id ?? null,
        tint,
      };
      return of
        ? ask<CampusEvent>("PUT", `/events/${of.id}`, form)
        : ask<CampusEvent>("POST", "/events", { ...form, room: room?.id ?? null });
    },
    {
      done: (e) => {
        stale("/events", "/day");
        close();
        if (!of) go(`/events/${e.id}`);
      },
    },
  );
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        if (!backwards) save.mutate();
      }}
    >
      <label className="field">
        <span>{say("اسمها", "Title")}</span>
        <input
          className="input"
          required
          minLength={3}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          dir="auto"
        />
      </label>
      <label className="field">
        <span>{say("أين؟", "Location")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={120}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder={say("معمل، أو مدرج، أو ملعب", "Lab, hall or pitch")}
          dir="auto"
        />
      </label>
      <div className="two">
        <label className="field">
          <span>{say("من", "From")}</span>
          <input
            className="input"
            type="datetime-local"
            required
            value={from}
            onChange={(e) => {
              // The end keeps its distance from the beginning.
              const length = Date.parse(to) - Date.parse(from);
              setFrom(e.target.value);
              if (e.target.value && length > 0) setTo(forInput(new Date(Date.parse(e.target.value) + length)));
            }}
          />
        </label>
        <label className="field">
          <span>{say("حتى", "To")}</span>
          <input className="input" type="datetime-local" required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {backwards && <p className="tip coral">{say("تنتهي قبل أن تبدأ", "End time must be after the start time")}</p>}
      <label className="field">
        <span>{say("تفاصيل", "Details")}</span>
        <textarea className="input" maxLength={3000} value={about} onChange={(e) => setAbout(e.target.value)} dir="auto" />
      </label>
      <div className="row">
        {(["purple", "coral", "teal"] as const).map((t) => (
          <button
            type="button"
            key={t}
            className={`swatch ${t}`}
            aria-pressed={tint === t}
            aria-label={t}
            onClick={() => setTint(t)}
          />
        ))}
        <span className="grow" />
        {picked && <Photo of={picked} ratio="1.6" sizes="90px" className="mini" />}
        <button type="button" className="btn little" onClick={cover.choose} disabled={cover.busy}>
          <Icon name="image" />
          {say("صورة", "Photo")}
        </button>
        {cover.field}
      </div>
      <Held of={held} />
      <button
        type="submit"
        className="btn main wide"
        disabled={!held.ok || save.isPending || cover.busy || backwards || title.trim().length < 3 || place.trim().length < 2}
      >
        {of ? say("حفظ", "Save") : say("إنشاء", "Create")}
      </button>
    </form>
  );
}
