import type { Card, Report, Role } from "@sutna/core/types";
import { useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { useMe, watches } from "../lib/me.tsx";
import { number, say } from "../lib/say.ts";
import { ago, dayMonth } from "../lib/time.ts";
import { PeoplePicker } from "../parts/person.tsx";
import { REASONS } from "../parts/report.tsx";
import { roleName } from "../ui/avatar.tsx";
import { Empty, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { usePicture } from "../ui/picture.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";

interface Numbers {
  people: number;
  roles: Partial<Record<Role, number>>;
  week: number;
  day: number;
  rooms: number;
  moments: number;
  guests: number;
  rides: number;
  weeks: { week: string; posts: number; remarks: number }[];
}
interface Desk {
  reports: Report[];
  numbers: Numbers;
  suspended: { id: string; name: string; email: string }[];
}
interface Line {
  n: number;
  at: string;
  actor: Card | null;
  action: string;
  target: string | null;
  words: string;
}

const KIND: Record<string, [string, string]> = {
  post: ["بوست", "Post"],
  remark: ["تعليق", "Comment"],
  person: ["شخص", "Person"],
  message: ["رسالة", "Message"],
  event: ["فعالية", "Event"],
  ride: ["مشوار", "Ride"],
  room: ["مجموعة", "Room"],
  moment: ["صورة في كتاب", "Picture in a book"],
  letter: ["رسالة لدفعة", "Letter"],
};

export function DeskPage() {
  const me = useMe();
  const { data, error } = useAsk<Desk>("/desk");
  const [tab, setTab] = useState<"reports" | "numbers" | "book" | "people">("reports");
  if (!watches(me)) return <Trouble of={null} />;
  return (
    <>
      <Top title={say("مكتب المشرفين", "The moderators' desk")} />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "reports"} onClick={() => setTab("reports")}>
          {say("البلاغات", "Reports")}
          {data && data.reports.length > 0 && <span className="new-count">{number(data.reports.length)}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === "numbers"} onClick={() => setTab("numbers")}>
          {say("أرقام", "Numbers")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "book"} onClick={() => setTab("book")}>
          {say("السجل", "The record")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "people"} onClick={() => setTab("people")}>
          {say("الناس", "People")}
        </button>
      </div>
      {error && <Trouble of={error} />}
      {!data && !error && <Spin />}
      {data && tab === "reports" && (
        <section className="block">
          {data.reports.map((r) => (
            <ReportCard of={r} key={r.id} />
          ))}
          {data.reports.length === 0 && (
            <Empty shape="t" title={say("مفيش بلاغات", "No reports")}>
              {say("كل حاجة هادية.", "All is quiet.")}
            </Empty>
          )}
        </section>
      )}
      {data && tab === "numbers" && <TheNumbers of={data.numbers} />}
      {tab === "book" && <Book />}
      {data && tab === "people" && <People admin={me.admin} suspended={data.suspended} />}
    </>
  );
}

function ReportCard({ of: r }: { of: Report }) {
  const [open, setOpen] = useState<"judge" | "opening" | null>(null);
  const reason = REASONS[r.reason] ?? { ar: r.reason, en: r.reason };
  const pictureId = r.kind === "moment" ? (/^picture ([0-9a-f-]{36})/.exec(r.copy)?.[1] ?? null) : null;
  const picture = usePicture(pictureId, "small");
  const to = {
    post: `/post/${r.target}`,
    person: `/people/${r.target}`,
    event: `/events/${r.target}`,
    room: `/rooms/${r.target}`,
    letter: `/letters/${r.target}`,
  }[r.kind];
  return (
    <article className="report">
      <header className="chips">
        <span className="chip coral">{say(reason.ar, reason.en)}</span>
        <span className="chip">{say(...(KIND[r.kind] ?? [r.kind, r.kind]))}</span>
        {r.count > 1 && <span className="chip">{say(`${r.count} بلاغات`, `${r.count} reports`)}</span>}
        {r.hidden && (
          <span className="chip purple">
            <Icon name="eye-slash" />
            {say("من غير اسم", "Without a name")}
          </span>
        )}
        <span className="dim small">{ago(r.at)}</span>
      </header>
      {picture && <img src={picture} alt="" className="mini" />}
      <blockquote dir="auto">
        {(pictureId ? r.copy.split("\n").slice(1).join("\n") : r.copy) || say("(صورة من غير كلام)", "(a picture without words)")}
      </blockquote>
      {r.words && (
        <p className="small" dir="auto">
          <span className="dim">{say("اللي بلّغ قال: ", "Who reported it said: ")}</span>
          {r.words}
        </p>
      )}
      <footer className="row">
        {to && (
          <Link href={to} className="btn little">
            {say("شوفها مكانها", "See it in place")}
          </Link>
        )}
        {r.hidden && (
          <button type="button" className="btn little" onClick={() => setOpen("opening")}>
            <Icon name="key" />
            {say("مين كتبها؟", "Who wrote it?")}
          </button>
        )}
        <span className="grow" />
        <button type="button" className="btn main little" onClick={() => setOpen("judge")}>
          {say("احكم", "Decide")}
        </button>
      </footer>
      {open === "judge" && (
        <Sheet title={say("القرار", "The decision")} onClose={() => setOpen(null)} narrow>
          <Judge of={r} />
        </Sheet>
      )}
      {open === "opening" && (
        <Sheet title={say("فتح اسم", "Opening a name")} onClose={() => setOpen(null)} narrow>
          <Opening of={r} />
        </Sheet>
      )}
    </article>
  );
}

function Judge({ of: r }: { of: Report }) {
  const close = useClose();
  const [why, setWhy] = useState("");
  const decide = useDo((remove: boolean) => ask("PUT", `/desk/reports/${r.id}`, { remove, why }), {
    done: () => {
      stale("/desk", "/feed");
      close();
    },
  });
  return (
    <div className="stack">
      <textarea
        className="input"
        value={why}
        minLength={3}
        maxLength={300}
        onChange={(e) => setWhy(e.target.value)}
        placeholder={say("ليه؟ السبب بيتكتب في السجل باسمك", "Why? The reason goes in the record, with your name")}
        aria-label={say("السبب", "Reason")}
        dir="auto"
      />
      <button
        type="button"
        className="btn bad wide"
        disabled={why.trim().length < 3 || decide.isPending}
        onClick={() => decide.mutate(true)}
      >
        {r.kind === "person" ? say("أوقف حسابه", "Suspend them") : say("شيلها", "Remove it")}
      </button>
      <button
        type="button"
        className="btn wide"
        disabled={why.trim().length < 3 || decide.isPending}
        onClick={() => decide.mutate(false)}
      >
        {say("سيبها، مفيهاش حاجة", "Keep it, nothing is wrong")}
      </button>
    </div>
  );
}

function Opening({ of: r }: { of: Report }) {
  const [why, setWhy] = useState("");
  const [who, setWho] = useState<Card | null>(null);
  const request = useDo(() => ask("POST", "/desk/openings", { item: r.target, why }), { done: () => stale("/desk") });
  const agree = useDo(() => ask<{ card: Card | null }>("PUT", `/desk/openings/${r.target}`), {
    done: ({ card }) => (setWho(card), stale("/desk")),
  });
  if (who) {
    return (
      <p>
        {say("كتبها ", "It was written by ")}
        <Link href={`/people/${who.id}`} className="strong at">
          <bdi>{who.name}</bdi>
        </Link>
        {say("، وده اتسجل.", ", and this was written down.")}
      </p>
    );
  }
  return (
    <div className="stack">
      <p className="tip">
        {say(
          "اللي سأل من غير اسمه اتوعد إن محدش يعرفه. الاسم بيتفتح بس لو فيه أذى، وبموافقة مشرفين اتنين، وكل خطوة بتتكتب في السجل.",
          "Whoever asked without a name was promised that nobody would know. It is opened only for harm, by two moderators, and each step is written down.",
        )}
      </p>
      {!r.opening && (
        <>
          <textarea
            className="input"
            minLength={10}
            maxLength={1000}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder={say("إيه الأذى اللي يستاهل؟", "What harm calls for it?")}
            aria-label={say("السبب", "Reason")}
            dir="auto"
          />
          <button
            type="button"
            className="btn main wide"
            disabled={why.trim().length < 10 || request.isPending}
            onClick={() => request.mutate()}
          >
            {say("اطلب فتحه", "Ask to open it")}
          </button>
        </>
      )}
      {r.opening && (
        <>
          <p>
            <bdi className="strong">{r.opening.asked_by.name}</bdi>
            {": "}
            <span dir="auto">{r.opening.reason}</span>
          </p>
          {r.opening.by_me && !r.opening.opened ? (
            <p className="dim">{say("مستني مشرف تاني يوافق.", "Another moderator has to agree.")}</p>
          ) : (
            <button type="button" className="btn bad wide" onClick={() => agree.mutate()}>
              {r.opening.opened ? say("شوف الاسم", "Read the name") : say("موافق، افتحه", "I agree, open it")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function TheNumbers({ of: n }: { of: Numbers }) {
  const most = Math.max(1, ...n.weeks.map((w) => w.posts + w.remarks));
  const TILES: [number, string, string][] = [
    [n.people, "على صوتنا", "On Sutna"],
    [n.week, "فتحوه الأسبوع ده", "Here this week"],
    [n.day, "فتحوه آخر ٢٤ ساعة", "Here in the last 24 hours"],
    [n.rooms, "مجموعة", "Rooms"],
    [n.guests, "حضروا فعاليات", "Came to events"],
    [n.rides, "ركبوا مع زمايلهم", "Shared a ride"],
    [n.moments, "صورة في كتب الدفعات", "Pictures in class books"],
  ];
  return (
    <section className="block stack">
      <div className="numbers">
        {TILES.map(([value, ar, en]) => (
          <div key={en}>
            <strong>{number(value)}</strong>
            <span className="dim small">{say(ar, en)}</span>
          </div>
        ))}
      </div>
      <h2>{say("مين هنا؟", "Who is here?")}</h2>
      <table className="plain">
        <tbody>
          {(Object.entries(n.roles) as [Role, number][])
            .sort(([, a], [, b]) => b - a)
            .map(([role, count]) => (
              <tr key={role}>
                <th scope="row">{roleName(role)}</th>
                <td className="meter-cell" aria-hidden>
                  <span className="meter">
                    <span style={{ width: `${(count / Math.max(1, n.people)) * 100}%` }} />
                  </span>
                </td>
                <td>{number(count)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <h2>{say("اتكتب كام في الأسبوع", "Written each week")}</h2>
      <table className="columns">
        <caption className="sr">
          {say("البوستات والتعليقات في آخر ٨ أسابيع", "Posts and comments in the last eight weeks")}
        </caption>
        <tbody>
          {n.weeks.map((w) => (
            <tr key={w.week}>
              <th scope="row">{dayMonth(w.week)}</th>
              <td
                style={{ height: `${((w.posts + w.remarks) / most) * 100}%` }}
                title={say(`${w.posts} بوست و${w.remarks} تعليق`, `${w.posts} posts and ${w.remarks} comments`)}
              >
                <span>{number(w.posts + w.remarks)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dim small">
        {say("أرقام بس. محدش يقدر يعرف منها مين عمل إيه.", "Numbers only. Nobody can tell from them who did what.")}
      </p>
    </section>
  );
}

const ACTIONS: Record<string, [string, string]> = {
  "removed post": ["شال بوست", "removed a post"],
  "removed remark": ["شال تعليق", "removed a comment"],
  "removed person": ["أوقف حساب", "suspended someone"],
  "removed message": ["شال رسالة", "removed a message"],
  "removed event": ["شال فعالية", "removed an event"],
  "removed ride": ["شال مشوار", "removed a ride"],
  "removed room": ["قفل مجموعة", "closed a room"],
  "removed moment": ["شال صورة من كتاب", "removed a picture"],
  "removed letter": ["شال رسالة لدفعة", "removed a letter"],
  "let back": ["رجّع حساب", "let someone back"],
  "asked to open": ["طلب فتح اسم", "asked to open a name"],
  "agreed to open": ["وافق على فتح اسم", "agreed to open a name"],
  "read a hidden name": ["قرا اسم اتفتح", "read an opened name"],
  "made moderator": ["خلّى حد مشرف", "made a moderator"],
  "no longer moderator": ["شال الإشراف من حد", "took moderation from someone"],
  "made official": ["خلّى مجموعة رسمية", "made a room official"],
  "no longer official": ["شال الصفة الرسمية", "took official standing away"],
};

function Book() {
  const { data } = useAsk<{ lines: Line[]; broken: number | null; mark: string | null }>("/desk/book");
  if (!data) return <Spin />;
  return (
    <section className="block">
      <p className={data.broken ? "tip coral" : "tip teal"}>
        <Icon name={data.broken ? "warning-circle" : "shield-check"} />
        {data.broken
          ? say(
              `السطر ${data.broken} اتغير أو اتشال من وراه.`,
              `Line ${data.broken} was changed, or one before it was taken out.`,
            )
          : say(
              "السجل سليم: كل سطر مربوط باللي قبله، ومفيش حاجة اتغيرت أو اتشالت.",
              "The record is whole: each line is tied to the one before it, and none was changed or taken out.",
            )}
      </p>
      {data.mark && (
        <p className="dim small">
          {say("علامة آخر سطر: ", "The mark of the last line: ")}
          <bdi className="strong">{data.mark}</bdi>.{" "}
          {say(
            "لو كتبتها عندك النهارده، تعرف بعدين إن مفيش حاجة قبلها اتكتبت من جديد.",
            "Keep it somewhere else, and later you can tell that nothing before it was written anew.",
          )}
        </p>
      )}
      {data.lines.map((l) => {
        const words = ACTIONS[l.action];
        return (
          <div className="book-line" key={l.n}>
            <span className="dim small">{number(l.n)}</span>
            <span className="grow">
              <bdi className="strong">{l.actor?.name ?? say("حد ساب صوتنا", "Someone who left")}</bdi>{" "}
              {words
                ? say(...words)
                : l.action.startsWith("kept")
                  ? say("ساب حاجة اتبلّغ عنها", "kept something that was reported")
                  : l.action}
              {l.words && (
                <span className="dim small block" dir="auto">
                  {l.words}
                </span>
              )}
            </span>
            <span className="dim small">{ago(l.at)}</span>
          </div>
        );
      })}
      {data.lines.length === 0 && <Empty shape="u" title={say("لسه مفيش حاجة في السجل", "Nothing in the record yet")} />}
    </section>
  );
}

function People({ admin, suspended }: { admin: boolean; suspended: Desk["suspended"] }) {
  const [chosen, setChosen] = useState<Card[]>([]);
  const [back, setBack] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const change = useDo((c: Record<string, unknown> & { id: string }) => ask("PUT", `/desk/people/${c.id}`, c), {
    done: () => {
      stale("/desk", "/people", "/search");
      setBack(null);
      setWhy("");
      setChosen([]);
      toast(say("اتعمل، واتكتب في السجل", "Done, and written in the record"));
    },
  });
  const one = chosen[0];
  return (
    <>
      <section className="block stack">
        <h2>{say("حسابات موقوفة", "Suspended")}</h2>
        {suspended.map((s) => (
          <div key={s.id} className="stack">
            <div className="row">
              <span className="grow">
                <bdi className="strong">{s.name}</bdi>
                <span className="dim small block ltr">{s.email}</span>
              </span>
              <button type="button" className="btn little" onClick={() => setBack(s.id)}>
                {say("رجّعه", "Let back")}
              </button>
            </div>
            {back === s.id && (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  change.mutate({ id: s.id, back: why });
                }}
              >
                <input
                  className="input grow"
                  minLength={3}
                  maxLength={300}
                  required
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder={say("ليه؟", "Why?")}
                  aria-label={say("السبب", "Reason")}
                  dir="auto"
                />
                <button type="submit" className="btn main little">
                  {say("رجّعه", "Let back")}
                </button>
              </form>
            )}
          </div>
        ))}
        {suspended.length === 0 && <p className="dim small">{say("محدش", "Nobody")}</p>}
      </section>
      {admin && (
        <section className="block stack">
          <h2>{say("الصفات والإشراف", "Roles and moderation")}</h2>
          <PeoplePicker chosen={chosen} set={(all) => setChosen(all.slice(-1))} most={1} />
          {one && (
            <div className="stack">
              <div className="chips">
                {(["student", "assistant", "professor", "staff"] as const).map((r) => (
                  <button
                    type="button"
                    className="chip"
                    key={r}
                    aria-pressed={one.role === r}
                    onClick={() => change.mutate({ id: one.id, role: r })}
                  >
                    {roleName(r)}
                  </button>
                ))}
              </div>
              <div className="row">
                <button type="button" className="btn grow" onClick={() => change.mutate({ id: one.id, moderator: true })}>
                  {say("خليه مشرف", "Make a moderator")}
                </button>
                <button type="button" className="btn grow" onClick={() => change.mutate({ id: one.id, moderator: false })}>
                  {say("شيل الإشراف", "End moderation")}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
}
