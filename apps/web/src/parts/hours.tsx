import type { Hours } from "@sutna/core/types";
import { useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { addToCalendar } from "../lib/calendar.ts";
import { say } from "../lib/say.ts";
import { clock, coming, forInput, fromInput } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Switch } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Stepper } from "./composer.tsx";
import { DayBlock } from "./event.tsx";
import { PersonRow } from "./person.tsx";

const again = () => stale("/hours", "/day");
const shut = (at: string) => Date.parse(at) <= Date.now();

/** Office hours as a row of turns. A free one is taken with a touch, and only the two know who took it. */
export function HoursCard({ of: h, named = true }: { of: Hours; named?: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const mine = h.my_turn === null ? undefined : h.turns[h.my_turn];
  const give = useDo((n: number) => ask("DELETE", `/hours/${h.id}/turns/${n}`), { done: again });
  const off = useDo(() => ask("DELETE", `/hours/${h.id}`), { done: again });
  const expected = h.turns.flatMap((t, n) => (t.by ? [{ ...t, n, by: t.by }] : []));
  return (
    <article className="hours">
      <DayBlock at={h.starts_at} tint="teal" />
      <div className="grow stack">
        {named && !h.mine && (
          <Link href={`/people/${h.owner.id}`} className="row">
            <Avatar of={h.owner} size={32} />
            <bdi className="strong">{h.owner.name}</bdi>
          </Link>
        )}
        <p>
          <strong>{coming(h.starts_at)}</strong>{" "}
          <span className="dim small">
            · <bdi>{h.place}</bdi> · {say(`${h.minutes} دقيقة لكل موعد`, `${h.minutes} minutes each`)}
          </span>
        </p>
        {h.words && (
          <p className="small" dir="auto">
            {h.words}
          </p>
        )}

        {h.mine ? (
          <>
            {expected.map((t) => (
              <PersonRow
                key={t.n}
                of={t.by}
                note={`${clock(t.at)}${t.by.words ? ` · ${t.by.words}` : ""}`}
                end={
                  <button
                    type="button"
                    className="round little"
                    aria-label={say(`إلغاء موعد ${t.by.name}`, `Cancel ${t.by.name}'s booking`)}
                    onClick={() =>
                      confirm(say(`هل تلغي موعد ${t.by.name}؟`, `Cancel ${t.by.name}'s booking?`)) && give.mutate(t.n)
                    }
                  >
                    <Icon name="x" />
                  </button>
                }
              />
            ))}
            <div className="row">
              <span className="grow dim small">
                {expected.length === 0
                  ? say("لم يحجز أحد بعد", "No bookings yet")
                  : say(`حُجز ${expected.length} من ${h.turns.length}`, `${expected.length} of ${h.turns.length} booked`)}
              </span>
              <button
                type="button"
                className="btn little bad"
                onClick={() =>
                  confirm(
                    say(
                      "هل تُلغي هذه الساعات؟ سيصل الخبر إلى من حجزوا.",
                      "Cancel these office hours? Anyone booked will be notified.",
                    ),
                  ) && off.mutate()
                }
              >
                {say("إلغاء", "Cancel")}
              </button>
            </div>
          </>
        ) : (
          <div className="turns" role="group" aria-label={say("المواعيد", "Slots")}>
            {h.turns.map((t, n) => (
              <button
                type="button"
                key={t.at}
                className={n === h.my_turn ? "turn mine" : "turn"}
                aria-pressed={n === h.my_turn || n === picked}
                disabled={(t.taken && n !== h.my_turn) || shut(t.at)}
                onClick={() => setPicked(n === picked || n === h.my_turn ? null : n)}
              >
                {n === h.my_turn && <Icon name="check" />}
                {clock(t.at)}
              </button>
            ))}
          </div>
        )}

        {picked !== null && <Take of={h} n={picked} done={() => setPicked(null)} />}
        {mine && picked === null && !shut(mine.at) && (
          <div className="row wrap">
            <span className="grow strong">{say(`موعدك ${clock(mine.at)}`, `Your slot is at ${clock(mine.at)}`)}</span>
            <button
              type="button"
              className="btn little"
              onClick={() =>
                addToCalendar({
                  id: `${h.id}-${h.my_turn}`,
                  title: say(`موعد مع ${h.owner.name}`, `With ${h.owner.name}`),
                  about: h.words,
                  place: h.place,
                  starts_at: mine.at,
                  ends_at: new Date(Date.parse(mine.at) + h.minutes * 60_000).toISOString(),
                  path: `/people/${h.owner.id}`,
                })
              }
            >
              <Icon name="calendar-plus" />
              {say("إضافة إلى التقويم", "Add to calendar")}
            </button>
            <button type="button" className="btn little bad" onClick={() => give.mutate(h.my_turn as number)}>
              {say("تنازل عنه", "Cancel booking")}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Take({ of: h, n, done }: { of: Hours; n: number; done: () => void }) {
  const [words, setWords] = useState("");
  const at = clock(h.turns[n]?.at as string);
  const take = useDo(() => ask("PUT", `/hours/${h.id}/turns/${n}`, { words }), {
    done: () => {
      again();
      toast(say(`موعدك ${at} مع ${h.owner.name}`, `Booked: ${at} with ${h.owner.name}`));
      done();
    },
    // Someone may have been faster. Then the row shows it.
    undo: again,
  });
  return (
    <form
      className="row wrap take"
      onSubmit={(e) => {
        e.preventDefault();
        take.mutate();
      }}
    >
      <input
        className="input grow"
        maxLength={300}
        value={words}
        dir="auto"
        onChange={(e) => setWords(e.target.value)}
        placeholder={say("موضوع اللقاء (اختياري)", "Topic (optional)")}
        aria-label={say("موضوع اللقاء", "Topic")}
      />
      <button type="submit" className="btn main little" disabled={take.isPending}>
        {say(`احجز ${at}`, `Book ${at}`)}
      </button>
    </form>
  );
}

/** On the page of someone who teaches or works here. */
export function HoursOf({ person, mine }: { person: string; mine: boolean }) {
  const { data } = useAsk<Hours[]>(`/hours?of=${person}`);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!data || (data.length === 0 && !mine)) return null;
  return (
    <section className="block" aria-label={say("الساعات المكتبية", "Office hours")}>
      <div className="row">
        <h2 className="grow">{say("الساعات المكتبية", "Office hours")}</h2>
        {mine && (
          <button type="button" className="btn soft little" onClick={() => setAdding(true)}>
            <Icon name="plus" />
            {say("إضافة", "Add")}
          </button>
        )}
      </div>
      {data.length === 0 && (
        <p className="dim small">
          {say(
            "حدد أوقات فراغك ليحجز الطلاب مواعيدهم بدل الانتظار على الباب.",
            "Set your available times so students can book instead of waiting at the door.",
          )}
        </p>
      )}
      {data.slice(0, all ? undefined : 2).map((h) => (
        <HoursCard of={h} named={false} key={h.id} />
      ))}
      {!all && data.length > 2 && (
        <button type="button" className="btn wide" onClick={() => setAll(true)}>
          {say(`${data.length - 2} أخرى`, `${data.length - 2} more`)}
        </button>
      )}
      {adding && <HoursSheet onClose={() => setAdding(false)} />}
    </section>
  );
}

export function HoursSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={say("ساعات مكتبية", "Office hours")} onClose={onClose}>
      <HoursForm />
    </Sheet>
  );
}

/** Tomorrow at eleven. */
const nextNoon = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(11, 0, 0, 0);
  return forInput(d);
};

function HoursForm() {
  const close = useClose();
  const [at, setAt] = useState(nextNoon);
  const [minutes, setMinutes] = useState(15);
  const [many, setMany] = useState(4);
  const [place, setPlace] = useState("");
  const [words, setWords] = useState("");
  const [weekly, setWeekly] = useState(false);
  const [weeks, setWeeks] = useState(4);
  const starts = fromInput(at || nextNoon());
  const ends = new Date(Date.parse(starts) + many * minutes * 60_000).toISOString();
  const send = useDo(
    () => ask("POST", "/hours", { place, words, starts_at: starts, ends_at: ends, minutes, weeks: weekly ? weeks : 1 }),
    {
      done: () => {
        again();
        toast(say("نُشرت ساعاتك المكتبية", "Your office hours are published"));
        close();
      },
    },
  );
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <label className="field">
        <span>{say("متى تبدأ؟", "Start time")}</span>
        <input
          className="input"
          type="datetime-local"
          required
          value={at}
          min={forInput(new Date())}
          onChange={(e) => setAt(e.target.value)}
        />
      </label>
      <label className="field">
        <span>{say("كم دقيقة لكل موعد؟", "Slot length")}</span>
        <select
          className="input"
          value={minutes}
          onChange={(e) => (
            setMinutes(Number(e.target.value)),
            setMany(Math.min(many, Math.floor(480 / Number(e.target.value))))
          )}
        >
          {[10, 15, 20, 30, 45, 60].map((m) => (
            <option value={m} key={m}>
              {say(`${m} دقيقة`, `${m} minutes`)}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <span className="grow strong">
          {say("كم موعدًا؟", "Number of slots")}
          <span className="dim small block">{say(`حتى ${clock(ends)}`, `Until ${clock(ends)}`)}</span>
        </span>
        <Stepper value={many} set={setMany} from={1} to={Math.min(24, Math.floor(480 / minutes))} />
      </div>
      <label className="field">
        <span>{say("أين؟", "Location")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={120}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder={say("مكتب ٢١٤، أو رابط", "Office 214 or a meeting link")}
          dir="auto"
        />
      </label>
      <label className="field">
        <span>{say("هل من ملاحظة لمن سيحضر؟", "Note for students")}</span>
        <input
          className="input"
          maxLength={300}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder={say("أحضر معك الرمز", "Please bring your code")}
          dir="auto"
        />
      </label>
      <Switch label={say("كل أسبوع", "Every week")} on={weekly} set={setWeekly} />
      {weekly && (
        <div className="row">
          <span className="grow strong">{say("لكم أسبوعًا؟", "Number of weeks")}</span>
          <Stepper value={weeks} set={setWeeks} from={2} to={16} />
        </div>
      )}
      <button type="submit" className="btn main wide" disabled={send.isPending || place.trim().length < 2 || !at}>
        {say("انشرها", "Publish")}
      </button>
    </form>
  );
}
