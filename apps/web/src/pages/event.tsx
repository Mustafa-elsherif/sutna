import type { CampusEvent, Card, Room, Tint } from "@sutna/core/types";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { addToCalendar } from "../lib/calendar.ts";
import { useMe } from "../lib/me.tsx";
import { many, number, say, SEATS } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { clock, forInput, fromInput, fullDate } from "../lib/time.ts";
import { Refused } from "../lib/transport.ts";
import { DayBlock, EventState, seatsLeft } from "../parts/event.tsx";
import { PersonRow } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { Avatar } from "../ui/avatar.tsx";
import { Bones, Shape, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo, usePicture } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Code, Reader } from "../ui/qr.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { back, Top } from "../ui/top.tsx";
import { Words } from "../ui/words.tsx";

export function EventPage({ id }: { id: string }) {
  const { data: e, error, refetch } = useAsk<CampusEvent>(`/events/${id}`);
  const [open, setOpen] = useState<"pass" | "door" | "edit" | "guests" | "menu" | "report" | null>(null);
  const cover = usePicture(e?.cover?.id ?? null, "large");
  const again = () => stale("/events", "/day");
  const join = useDo((state: "going" | "maybe") => ask("PUT", `/events/${id}/me`, { state }), { done: again });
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
  const left = seatsLeft(e);
  const over = Date.parse(e.ends_at) < Date.now();
  return (
    <>
      <header className={`cover tall ${e.tint}`}>
        {cover ? (
          <img src={cover} alt={e.cover?.words} />
        ) : (
          <Shape of={e.tint === "coral" ? "s" : e.tint === "teal" ? "t" : "u"} tint="rgb(255 255 255 / 0.16)" />
        )}
        <button type="button" className="round glass" onClick={back} aria-label={say("ارجع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <span className="grow" />
        <button
          type="button"
          className="round glass"
          onClick={() => void share(`/events/${e.id}`, e.title)}
          aria-label={say("ابعت", "Share")}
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
              {clock(e.starts_at)} {say("لحد", "to")} {clock(e.ends_at)}
            </span>
          </span>
        </p>
        <p className="row">
          <Icon name="map-pin" />
          <span dir="auto">{e.place}</span>
        </p>
        {e.seats !== null && (
          <div className="row">
            <Icon name="armchair" />
            <span className="grow">
              {say(`${number(e.going)} من ${number(e.seats)} مكان`, `${number(e.going)} of ${number(e.seats)} seats`)}
              <span className="meter">
                <span style={{ width: `${Math.min(100, (e.going / e.seats) * 100)}%` }} />
              </span>
            </span>
          </div>
        )}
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
          {e.my_state === "going" ? (
            <>
              <button type="button" className="btn main grow" onClick={() => setOpen("pass")}>
                <Icon name="ticket" full />
                {say("تذكرتي", "My pass")}
              </button>
              <button type="button" className="btn" onClick={() => leave.mutate()} disabled={leave.isPending || e.came}>
                {say("مش هاجي", "Not coming")}
              </button>
            </>
          ) : e.my_state === "waiting" ? (
            <>
              <p className="grow dim small">
                {say(
                  "إنت في الانتظار. أول ما مكان يفضى هيبقى ليك وهنقولك.",
                  "You are waiting. When a seat opens it is yours, and we will tell you.",
                )}
              </p>
              <button type="button" className="btn" onClick={() => leave.mutate()}>
                {say("خلاص", "Never mind")}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn main grow" onClick={() => join.mutate("going")} disabled={join.isPending}>
                {left === 0 ? say("ادخل الانتظار", "Join the queue") : say("هاجي", "I am coming")}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={e.my_state === "maybe"}
                onClick={() => (e.my_state === "maybe" ? leave.mutate() : join.mutate("maybe"))}
              >
                {say("يمكن", "Maybe")}
              </button>
            </>
          )}
          <button
            type="button"
            className="round"
            onClick={() => addToCalendar({ ...e, path: `/events/${e.id}` })}
            aria-label={say("ضيفها للتقويم", "Add to calendar")}
          >
            <Icon name="calendar-plus" />
          </button>
        </section>
      )}
      {e.off && <p className="tip coral">{say("الفعالية دي اتلغت", "This event was called off")}</p>}
      {e.mine && !e.off && (
        <section className="event-acts">
          <button type="button" className="btn soft grow" onClick={() => setOpen("door")}>
            <Icon name="scan" />
            {say("سجّل الحضور عند الباب", "Check people in at the door")}
          </button>
        </section>
      )}
      {e.about && (
        <section className="block">
          <h2>{say("عنها", "About")}</h2>
          <Words of={e.about} />
        </section>
      )}
      {e.going > 0 && (
        <section className="block">
          <button type="button" className="row wide" onClick={() => setOpen("guests")}>
            <h2 className="grow">{say(`رايحين (${number(e.going)})`, `Going (${number(e.going)})`)}</h2>
            <span className="at">{say("شوف الكل", "See all")}</span>
          </button>
          {e.faces.slice(0, 3).map((c) => (
            <PersonRow of={c} key={c.id} />
          ))}
        </section>
      )}

      {open === "pass" && <PassSheet event={e} onClose={() => setOpen(null)} />}
      {open === "door" && <DoorSheet event={e} onClose={() => setOpen(null)} />}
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
            {say("عدّل", "Edit")}
          </button>
          <button
            type="button"
            className="bad"
            onClick={() =>
              confirm(say("تلغي الفعالية؟ كل اللي رايحين هيوصلهم خبر.", "Call it off? Everyone going will be told.")) &&
              off.mutate()
            }
          >
            <Icon name="prohibit" />
            {say("إلغاء الفعالية", "Call it off")}
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => talk.mutate()}>
            <Icon name="chat-circle-dots" />
            {say("اسأل المنظم", "Ask the host")}
          </button>
          <button type="button" onClick={() => then("report")}>
            <Icon name="flag" />
            {say("بلّغ عنها", "Report")}
          </button>
        </>
      )}
    </div>
  );
}

function PassSheet({ event: e, onClose }: { event: CampusEvent; onClose: () => void }) {
  const me = useMe();
  const { data } = useAsk<{ pass: string | null }>(`/events/${e.id}/pass`);
  return (
    <Sheet title={say("تذكرتي", "My pass")} onClose={onClose} narrow>
      <div className={`pass ${e.tint}`}>
        <DayBlock at={e.starts_at} tint={e.tint} />
        <h3 dir="auto">{e.title}</h3>
        <p className="dim">
          {clock(e.starts_at)} · <bdi>{e.place}</bdi>
        </p>
        {data?.pass ? <Code of={data.pass} label={say("كود الدخول", "The code for the door")} /> : <Spin />}
        <p className="strong">
          <bdi>{me.name}</bdi>
        </p>
        <p className="dim small">
          {e.came
            ? say("دخلت بيها خلاص", "Used at the door already")
            : say("وريها عند الباب. بتشتغل مرة واحدة.", "Show it at the door. It works once.")}
        </p>
      </div>
    </Sheet>
  );
}

/** The host's side of the door: read a phone, see a name, let them in. */
function DoorSheet({ event: e, onClose }: { event: CampusEvent; onClose: () => void }) {
  const [came, setCame] = useState<{ card: Card; at: number }[]>([]);
  const [bad, setBad] = useState("");
  const check = useDo((pass: string) => ask<Card>("POST", `/events/${e.id}/check-in`, { pass }), {
    quiet: true,
    done: (card) => {
      setBad("");
      setCame((all) => [{ card, at: Date.now() }, ...all]);
      navigator.vibrate?.(60);
      stale(`/events/${e.id}`);
    },
  });
  const onRead = (words: string) => {
    if (!/^[0-9a-f-]{36}$/.test(words)) return setBad(say("ده مش كود من صوتنا", "That is not a code of Sutna's"));
    check.mutate(words, {
      onError: (error) => {
        navigator.vibrate?.([80, 60, 80]);
        setBad(
          error instanceof Refused && error.code === "not-on-the-list"
            ? say("الكود ده دخل قبل كده، أو مش للفعالية دي", "This code was used already, or is for another event")
            : say("حصلت مشكلة. جرب تاني.", "Something went wrong. Try again."),
        );
      },
    });
  };
  return (
    <Sheet title={say("تسجيل الحضور", "At the door")} onClose={onClose}>
      <Reader onRead={onRead} />
      <div aria-live="assertive">
        {bad && <p className="tip coral">{bad}</p>}
        {came[0] && !bad && (
          <p className="tip teal">
            <Icon name="check" />
            {say(`أهلا يا ${came[0].card.name}`, `Welcome, ${came[0].card.name}`)}
          </p>
        )}
      </div>
      {came.map(({ card, at }) => (
        <PersonRow of={card} key={at} end={<span className="dim small">{clock(at)}</span>} />
      ))}
    </Sheet>
  );
}

function GuestsSheet({ event: e, onClose }: { event: CampusEvent; onClose: () => void }) {
  const { data } = useAsk<(Card & { state: string; came: boolean })[]>(`/events/${e.id}/guests`);
  return (
    <Sheet title={say("الحاضرين", "Guests")} onClose={onClose}>
      {!data && <Spin />}
      {data?.map((g) => (
        <PersonRow
          of={g}
          key={g.id}
          end={
            g.came ? (
              <span className="chip teal">
                <Icon name="check" />
                {say("وصل", "Here")}
              </span>
            ) : g.state === "waiting" ? (
              <span className="chip">{say("مستني", "Waiting")}</span>
            ) : g.state === "maybe" ? (
              <span className="chip">{say("يمكن", "Maybe")}</span>
            ) : null
          }
        />
      ))}
    </Sheet>
  );
}

export function EventSheet({ of, room, onClose }: { of?: CampusEvent; room?: Room; onClose: () => void }) {
  return (
    <Sheet title={of ? say("عدّل الفعالية", "Edit the event") : say("فعالية جديدة", "New event")} onClose={onClose}>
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
  const [seats, setSeats] = useState(of?.seats ? String(of.seats) : "");
  const [tint, setTint] = useState<Tint>(of?.tint ?? room?.tint ?? "coral");
  const cover = usePictures(of?.cover ? [of.cover] : [], 1);
  const picked = cover.pictures[0];
  const backwards = Date.parse(to) <= Date.parse(from);
  const save = useDo(
    () => {
      const form = {
        title,
        about,
        place,
        starts_at: fromInput(from),
        ends_at: fromInput(to),
        seats: seats ? Number(seats) : null,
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
        <span>{say("فين؟", "Where?")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={120}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder={say("معمل، مدرج، ملعب", "A lab, a hall, the pitch")}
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
          <span>{say("لحد", "To")}</span>
          <input className="input" type="datetime-local" required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {backwards && <p className="tip coral">{say("بتخلص قبل ما تبدأ", "It ends before it begins")}</p>}
      <label className="field">
        <span>{say("كام مكان؟", "How many seats?")}</span>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          max={5000}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          placeholder={say("سيبها فاضية لو مفتوحة للكل", "Leave empty when there is room for all")}
        />
        {seats && (
          <small>
            {say(
              `بعد ${many(Number(seats), SEATS)} الباقي بيستنى، وأي مكان يفضى بيروح للأول`,
              `After ${many(Number(seats), SEATS)} the rest wait, and a seat that opens goes to the first`,
            )}
          </small>
        )}
      </label>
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
          {say("صورة", "Picture")}
        </button>
        {cover.field}
      </div>
      <button
        type="submit"
        className="btn main wide"
        disabled={save.isPending || cover.busy || backwards || title.trim().length < 3 || place.trim().length < 2}
      >
        {of ? say("احفظ", "Save") : say("اعملها", "Make it")}
      </button>
    </form>
  );
}
