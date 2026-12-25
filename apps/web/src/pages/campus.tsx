import type { CampusEvent, Hours, Ride } from "@sutna/core/types";
import { AREAS } from "@sutna/core/university";
import { type ReactNode, useEffect, useRef, useState } from "react";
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
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    // The one in use is brought into sight on a narrow screen, and the page itself stays where it is.
    const [nav, one] = [tabs.current, tabs.current?.querySelector<HTMLElement>(`[data-part="${here}"]`)];
    if (nav && one) nav.scrollLeft += one.getBoundingClientRect().left - nav.getBoundingClientRect().left - 80;
  }, [here]);
  return (
    <>
      <Top home title={say("الجامعة", "Campus")} end={<New part={here} />} />
      <nav className="tabs" ref={tabs} aria-label={say("أقسام الجامعة", "Campus sections")}>
        {PARTS.map(([p, ar, en]) => (
          <Link
            key={p}
            data-part={p}
            href={p === "events" ? "/campus" : `/campus/${p}`}
            aria-current={p === here ? "page" : undefined}
            replace
          >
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
            <Empty shape="t" title={say("لا يوجد فريق يبحث عن أعضاء", "No open teams")}>
              {say("هل لديك فكرة أو مسابقة؟ اذكر من تحتاج.", "Have an idea or a competition? Post who you're looking for.")}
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
    lost: ["مفقود أو معثور عليه", "Lost or found"],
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
    return away === 0 ? say("اليوم", "Today") : away === 1 ? say("غدًا", "Tomorrow") : fullDate(day);
  };
  return (
    <>
      <Filter
        value={when}
        set={setWhen}
        of={[
          ["coming", "القادمة", "Upcoming"],
          ["mine", "فعالياتي", "My events"],
          ["past", "السابقة", "Past"],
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
              ? say("لم تسجل حضورك في أي فعالية بعد", "You haven't joined any events yet")
              : say("لا توجد فعاليات", "No events yet")
          }
        >
          {when === "coming" &&
            say("أنشئ واحدة: ورشة، أو مباراة، أو جلسة مذاكرة.", "Create one: a workshop, a match or a study session.")}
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
          "لكل طالب موعده دون انتظار على الباب. ولا يعرف بحجزك إلا من حجزت لديه.",
          "Book a slot instead of waiting at the door. Only the person you book with can see your name.",
        )}
      </p>
      {mine.length > 0 && (
        <section className="block">
          <h2>{teaches(me) ? say("ساعاتك", "Your office hours") : say("مواعيدك", "Your bookings")}</h2>
          {mine.map((h) => (
            <HoursCard of={h} key={h.id} />
          ))}
        </section>
      )}
      {others.length > 0 && (
        <section className="block">
          <h2>{say("القادم في مدرستك", "Upcoming in your school")}</h2>
          {others.map((h) => (
            <HoursCard of={h} key={h.id} />
          ))}
        </section>
      )}
      {mine.length + others.length === 0 && (
        <Empty shape="u" title={say("لا توجد ساعات مكتبية معلنة", "No office hours available")}>
          {teaches(me)
            ? say("حدد أوقات فراغك، ويحجز الطلبة أدوارهم.", "Set your available times so students can book a slot.")
            : say(
                "حين ينشر عضو هيئة تدريس أو معيد ساعاته، ستجدها هنا وعلى صفحته.",
                "Office hours published by your instructors appear here and on their profiles.",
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
          ["to", "إلى الجامعة", "To campus"],
          ["from", "من الجامعة", "From campus"],
          ["mine", "مشاويري", "My rides"],
        ]}
      />
      <p className="tip">
        <Icon name="shield-check" />
        {say(
          "تظهر نقطة اللقاء بعد موافقة السائق. اطّلع على صفحته أولًا، وأخبر أحدًا بأنك سترافقه.",
          "The exact pickup point appears once the driver accepts. Check the driver's profile first, and tell someone who you're riding with.",
        )}
      </p>
      {error && <Trouble of={error} again={() => void refetch()} />}
      {!data && !error && <Spin />}
      {data?.map((r) => (
        <RideCard of={r} key={r.id} />
      ))}
      {data?.length === 0 && (
        <Empty shape="t" title={say("لا توجد مشاوير", "No rides")}>
          {say("ستقود سيارتك على أي حال؟ اصطحب معك أحدًا.", "Driving to campus? Offer a seat.")}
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
          ["found", "معثورات", "Found"],
          ["lost", "مفقودات", "Lost"],
        ]}
      />
      <Posts
        key={kind}
        path={`/board/${kind}?open=true`}
        empty={
          <Empty
            shape="s"
            title={kind === "lost" ? say("لا توجد مفقودات", "No lost items") : say("لم يعثر أحد على شيء", "No found items")}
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
          ["open", "بانتظار إجابة", "Unanswered"],
          ["all", "كل الأسئلة", "All questions"],
        ]}
      />
      <Posts
        key={open}
        path={`/board/question?open=${open === "open"}`}
        empty={<Empty shape="u" title={say("لا توجد أسئلة", "No questions yet")} />}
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
          ["to", "إلى الجامعة", "To campus"],
          ["from", "من الجامعة", "From campus"],
        ]}
      />
      <label className="field">
        <span>
          {way === "to" ? say("من أين تنطلق؟", "Where are you leaving from?") : say("إلى أين تعود؟", "Where are you heading?")}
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
        <span>{say("أين يكون اللقاء تحديدًا؟", "Exact pickup point")}</span>
        <input className="input" maxLength={120} value={spot} onChange={(e) => setSpot(e.target.value)} dir="auto" />
        <small>{say("يظهر لمن توافق عليهم فقط", "Visible only to riders you accept")}</small>
      </label>
      <label className="field">
        <span>{say("متى؟", "When?")}</span>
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
        <span className="grow strong">{say("كم مقعدًا شاغرًا؟", "Available seats")}</span>
        <Stepper value={seats} set={setSeats} from={1} to={14} />
      </div>
      <Switch label={say("للطالبات فقط", "Women only")} on={women} set={setWomen} />
      <label className="field">
        <span>{say("هل من شيء آخر؟", "Anything else?")}</span>
        <input
          className="input"
          maxLength={300}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder={say("نتقاسم الوقود، والتدخين ممنوع", "Fuel is shared, no smoking")}
          dir="auto"
        />
      </label>
      <button type="submit" className="btn main wide" disabled={send.isPending || area.trim().length < 2}>
        {say("نشر المشوار", "Publish ride")}
      </button>
    </form>
  );
}
