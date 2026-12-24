import type { CampusEvent, Hours, Ride } from "@sutna/core/types";
import { AREAS } from "@sutna/core/university";
import { type ReactNode, useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { group } from "../lib/group.ts";
import { languageNow, say } from "../lib/say.ts";
import { teaches, useMe } from "../lib/me.tsx";
import { daysAway, forInput, fromInput, fullDate } from "../lib/time.ts";
import { Composer, Stepper } from "../parts/composer.tsx";
import { EventCard } from "../parts/event.tsx";
import { HoursCard, HoursSheet } from "../parts/hours.tsx";
import { RideCard } from "../parts/ride.tsx";
import { Bones, Empty, Spin, Switch, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { Top } from "../ui/top.tsx";
import { EventSheet } from "./event.tsx";
import { Posts } from "./home.tsx";

type Part = "events" | "hours" | "rides" | "teams" | "lost" | "questions";
const PARTS: [Part, string, string][] = [
  ["events", "الفعاليات", "Events"],
  ["hours", "المواعيد", "Office hours"],
  ["rides", "المشاوير", "Rides"],
  ["teams", "الفرق", "Teams"],
  ["lost", "المفقودات", "Lost and found"],
  ["questions", "الأسئلة", "Questions"],
];

export function Campus({ part = "events" }: { part?: string }) {
  const here = PARTS.some(([p]) => p === part) ? (part as Part) : "events";
  return (
    <>
      <Top home title={say("الجامعة", "Campus")} end={<New part={here} />} />
      <nav className="tabs" aria-label={say("أقسام الجامعة", "Parts of campus")}>
        {PARTS.map(([p, ar, en]) => (
          <Link key={p} href={p === "events" ? "/campus" : `/campus/${p}`} aria-current={p === here ? "page" : undefined} replace>
            {say(ar, en)}
          </Link>
        ))}
      </nav>
      {here === "events" && <Events />}
      {here === "hours" && <OfficeHours />}
      {here === "rides" && <Rides />}
      {here === "teams" && (
        <Posts
          path="/board/team?open=true"
          empty={
            <Empty shape="t" title={say("مفيش فرق بتدور على حد", "No team is looking for anyone")}>
              {say("عندك فكرة أو مسابقة؟ اكتب محتاج مين.", "Have an idea or a contest? Say whom you need.")}
            </Empty>
          }
        />
      )}
      {here === "lost" && <Lost />}
      {here === "questions" && <Questions />}
    </>
  );
}

function New({ part }: { part: Part }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (part === "hours" && !teaches(me)) return null;
  const words: Record<Part, [string, string]> = {
    events: ["فعالية", "Event"],
    hours: ["ساعات", "Hours"],
    rides: ["مشوار", "Ride"],
    teams: ["فريق", "Team"],
    lost: ["ضاع أو لقيت", "Lost or found"],
    questions: ["سؤال", "Question"],
  };
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn soft little" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {say(...words[part])}
      </button>
      {open && part === "events" && <EventSheet onClose={close} />}
      {open && part === "hours" && <HoursSheet onClose={close} />}
      {open && part === "rides" && <RideSheet onClose={close} />}
      {open && part === "teams" && <Composer kind="team" onClose={close} />}
      {open && part === "lost" && <Composer kind="lost" onClose={close} />}
      {open && part === "questions" && <Composer kind="question" onClose={close} />}
    </>
  );
}

const Filter = <T extends string>({ value, set, of }: { value: T; set: (to: T) => void; of: [T, string, string][] }) => (
  <Radios
    className="filter"
    label={say("اعرض", "Show")}
    value={value}
    set={set}
    of={of.map(([value, ar, en]) => ({ value, label: say(ar, en) }))}
  />
);

function Events() {
  const [when, setWhen] = useState<"coming" | "mine" | "past">("coming");
  const { data, error, refetch } = useAsk<CampusEvent[]>(`/events?when=${when}`);
  const days = group(data ?? [], (e) => new Date(e.starts_at).toDateString());
  const nameOf = (day: string): string => {
    const away = daysAway(day);
    return away === 0 ? say("النهارده", "Today") : away === 1 ? say("بكرة", "Tomorrow") : fullDate(day);
  };
  return (
    <>
      <Filter
        value={when}
        set={setWhen}
        of={[
          ["coming", "الجاي", "Coming"],
          ["mine", "بتاعتي", "Mine"],
          ["past", "اللي فات", "Past"],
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
          title={when === "mine" ? say("مش رايح حاجة لسه", "You are going to nothing yet") : say("مفيش فعاليات", "No events")}
        >
          {when === "coming" &&
            say("اعمل واحدة: ورشة، ماتش، أو قعدة مذاكرة.", "Make one: a workshop, a match, or a study evening.")}
        </Empty>
      )}
    </>
  );
}

/** The turns I hold and the hours I keep, then those of the people who teach me. */
function OfficeHours() {
  const me = useMe();
  const { data: mine, error, refetch } = useAsk<Hours[]>("/hours?mine=true");
  const { data: near } = useAsk<Hours[]>("/hours");
  const held = new Set(mine?.map((h) => h.id));
  const others = (near ?? []).filter((h) => !held.has(h.id) && !h.mine);
  if (error) return <Trouble of={error} again={() => void refetch()} />;
  if (!mine || !near) return <Bones />;
  return (
    <>
      <p className="tip">
        {say(
          "كل واحد بياخد دوره من غير طابور على الباب. اللي بتحجز عنده بس هو اللي يعرف إنه إنت.",
          "Everyone gets a turn, and nobody queues at the door. Only the one you take it with knows it was you.",
        )}
      </p>
      {mine.length > 0 && (
        <section className="block">
          <h2>{teaches(me) ? say("ساعاتك", "Your hours") : say("مواعيدك", "Your turns")}</h2>
          {mine.map((h) => (
            <HoursCard of={h} key={h.id} />
          ))}
        </section>
      )}
      {others.length > 0 && (
        <section className="block">
          <h2>{say("الجاي في مدرستك", "Coming in your school")}</h2>
          {others.map((h) => (
            <HoursCard of={h} key={h.id} />
          ))}
        </section>
      )}
      {mine.length + others.length === 0 && (
        <Empty shape="u" title={say("مفيش ساعات مكتبية معلنة", "No office hours have been put up")}>
          {teaches(me)
            ? say("قول إنت فاضي إمتى، والطلبة يحجزوا دورهم.", "Say when you are free, and students take turns.")
            : say(
                "لما دكتور أو معيد ينزل ساعاته هتلاقيها هنا وعلى صفحته.",
                "When someone who teaches you puts them up, they are here and on their page.",
              )}
        </Empty>
      )}
    </>
  );
}

function Rides() {
  const [view, setView] = useState<"to" | "from" | "mine">(new Date().getHours() < 13 ? "from" : "to");
  const { data, error, refetch } = useAsk<Ride[]>(view === "mine" ? "/rides?mine=true" : `/rides?way=${view}`);
  return (
    <>
      <Filter
        value={view}
        set={setView}
        of={[
          ["to", "رايح الجامعة", "To campus"],
          ["from", "راجع منها", "From campus"],
          ["mine", "مشاويري", "My rides"],
        ]}
      />
      <p className="tip">
        <Icon name="shield-check" />
        {say(
          "المكان بالظبط بيبان بعد ما السواق يوافق. شوف صفحة السواق الأول، وقول لحد إنك راكب معاه.",
          "The exact meeting place shows once the driver agrees. Look at the driver's page first, and tell someone whom you ride with.",
        )}
      </p>
      {error && <Trouble of={error} again={() => void refetch()} />}
      {!data && !error && <Spin />}
      {data?.map((r) => (
        <RideCard of={r} key={r.id} />
      ))}
      {data?.length === 0 && (
        <Empty shape="t" title={say("مفيش مشاوير", "No rides")}>
          {say("رايح بعربيتك؟ خد حد معاك.", "Driving anyway? Take someone along.")}
        </Empty>
      )}
    </>
  );
}

function Lost() {
  const [kind, setKind] = useState<"lost" | "found">("found");
  return (
    <>
      <Filter
        value={kind}
        set={setKind}
        of={[
          ["found", "حاجات اتلقت", "Found"],
          ["lost", "حاجات ضايعة", "Lost"],
        ]}
      />
      <Posts
        key={kind}
        path={`/board/${kind}?open=true`}
        empty={
          <Empty
            shape="s"
            title={kind === "lost" ? say("مفيش حاجة ضايعة", "Nothing is lost") : say("محدش لقى حاجة", "Nothing was found")}
          />
        }
      />
    </>
  );
}

function Questions() {
  const [open, setOpen] = useState<"open" | "all">("open");
  return (
    <>
      <Filter
        value={open}
        set={setOpen}
        of={[
          ["open", "مستنية إجابة", "Waiting for an answer"],
          ["all", "كل الأسئلة", "All questions"],
        ]}
      />
      <Posts
        key={open}
        path={`/board/question?open=${open === "open"}`}
        empty={<Empty shape="u" title={say("مفيش أسئلة", "No questions")} />}
      />
    </>
  );
}

function RideSheet({ onClose }: { onClose: () => void }): ReactNode {
  return (
    <Sheet title={say("مشوار جديد", "New ride")} onClose={onClose}>
      <RideForm />
    </Sheet>
  );
}

/** Tomorrow at eight, which is when most people set out. */
const nextMorning = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  return forInput(d);
};

function RideForm() {
  const close = useClose();
  const [way, setWay] = useState<"to" | "from">("to");
  const [area, setArea] = useState("");
  const [spot, setSpot] = useState("");
  const [at, setAt] = useState(nextMorning);
  const [seats, setSeats] = useState(3);
  const [women, setWomen] = useState(false);
  const [words, setWords] = useState("");
  const send = useDo(() => ask("POST", "/rides", { way, area, spot, leaves_at: fromInput(at), seats, for_women: women, words }), {
    done: () => {
      stale("/rides", "/day");
      close();
    },
  });
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <Filter
        value={way}
        set={setWay}
        of={[
          ["to", "رايح الجامعة", "To campus"],
          ["from", "راجع منها", "From campus"],
        ]}
      />
      <label className="field">
        <span>
          {way === "to"
            ? say("هتتحرك منين؟", "Where do you set out from?")
            : say("راجع على فين؟", "Where are you going back to?")}
        </span>
        <input
          className="input"
          list="areas"
          required
          minLength={2}
          maxLength={60}
          value={area}
          onChange={(e) => setArea(e.target.value)}
          dir="auto"
        />
        <datalist id="areas">
          {AREAS.map((a) => (
            <option key={a.en}>{a[languageNow()]}</option>
          ))}
        </datalist>
      </label>
      <label className="field">
        <span>{say("هتتقابلوا فين بالظبط؟", "Where exactly do you meet?")}</span>
        <input className="input" maxLength={120} value={spot} onChange={(e) => setSpot(e.target.value)} dir="auto" />
        <small>{say("مش هيبان غير للي توافق عليهم", "Shown only to those you accept")}</small>
      </label>
      <label className="field">
        <span>{say("إمتى؟", "When?")}</span>
        <input
          className="input"
          type="datetime-local"
          required
          value={at}
          min={forInput(new Date())}
          onChange={(e) => setAt(e.target.value)}
        />
      </label>
      <div className="row">
        <span className="grow strong">{say("كام مكان فاضي؟", "How many free seats?")}</span>
        <Stepper value={seats} set={setSeats} from={1} to={14} />
      </div>
      <Switch label={say("للبنات بس", "Women only")} on={women} set={setWomen} />
      <label className="field">
        <span>{say("حاجة تانية؟", "Anything else?")}</span>
        <input
          className="input"
          maxLength={300}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder={say("بنقسم البنزين، مفيش تدخين", "We share the petrol, no smoking")}
          dir="auto"
        />
      </label>
      <button type="submit" className="btn main wide" disabled={send.isPending || area.trim().length < 2}>
        {say("انشر المشوار", "Offer the ride")}
      </button>
    </form>
  );
}
