import type { Card, Report, Role, Watched } from "@sutna/core/types";
import { useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { useMe, watches } from "../lib/me.tsx";
import { about } from "../lib/places.ts";
import { number, say } from "../lib/say.ts";
import { ago, dayMonth } from "../lib/time.ts";
import { REASONS } from "../parts/report.tsx";
import { Avatar, roleName } from "../ui/avatar.tsx";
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
  post: ["منشور", "Post"],
  remark: ["تعليق", "Comment"],
  person: ["شخص", "Person"],
  message: ["رسالة", "Message"],
  event: ["فعالية", "Event"],
  ride: ["مشوار", "Ride"],
  room: ["مجموعة", "Group"],
  moment: ["صورة في كتاب", "Class book photo"],
  letter: ["رسالة إلى دفعة", "Letter"],
};

export function DeskPage() {
  const me = useMe();
  const { data, error } = useAsk<Desk>("/desk");
  const [tab, setTab] = useState<"reports" | "numbers" | "book" | "people">("reports");
  if (!watches(me)) return <Trouble of={null} />;
  return (
    <>
      <Top title={say("مكتب المشرفين", "Moderation")} />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "reports"} onClick={() => setTab("reports")}>
          {say("البلاغات", "Reports")}
          {data && data.reports.length > 0 && <span className="new-count">{number(data.reports.length)}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === "numbers"} onClick={() => setTab("numbers")}>
          {say("أرقام", "Insights")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "book"} onClick={() => setTab("book")}>
          {say("السجل", "Audit log")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "people"} onClick={() => setTab("people")}>
          {say("المستخدمون", "People")}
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
            <Empty shape="t" title={say("لا توجد بلاغات", "No reports")}>
              {say("كل شيء هادئ.", "You're all caught up.")}
            </Empty>
          )}
        </section>
      )}
      {data && tab === "numbers" && <TheNumbers of={data.numbers} />}
      {tab === "book" && <Book />}
      {tab === "people" && <People admin={me.admin} />}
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
        {r.held && (
          <span className="chip teal">
            <Icon name="eye-slash" />
            {say("محجوب حتى المراجعة", "Hidden until reviewed")}
          </span>
        )}
        {r.hidden && (
          <span className="chip purple">
            <Icon name="eye-slash" />
            {say("دون اسم", "Anonymous")}
          </span>
        )}
        <span className="dim small">{ago(r.at)}</span>
      </header>
      {picture && <img src={picture} alt="" className="mini" />}
      <blockquote dir="auto">
        {(pictureId ? r.copy.split("\n").slice(1).join("\n") : r.copy) || say("(صورة دون وصف)", "(photo without caption)")}
      </blockquote>
      {r.words && (
        <p className="small" dir="auto">
          <span className="dim">{say("قال المبلِّغ: ", "Reporter's note: ")}</span>
          {r.words}
        </p>
      )}
      <footer className="row">
        {to && (
          <Link href={to} className="btn little">
            {say("عرضها في موضعها", "View in context")}
          </Link>
        )}
        {r.hidden && (
          <button type="button" className="btn little" onClick={() => setOpen("opening")}>
            <Icon name="key" />
            {say("من كتبها؟", "View author")}
          </button>
        )}
        <span className="grow" />
        <button type="button" className="btn main little" onClick={() => setOpen("judge")}>
          {say("اتخذ القرار", "Review")}
        </button>
      </footer>
      {open === "judge" && (
        <Sheet title={say("القرار", "Decision")} onClose={() => setOpen(null)} narrow>
          <Judge of={r} />
        </Sheet>
      )}
      {open === "opening" && (
        <Sheet title={say("كشف اسم", "Identity requests")} onClose={() => setOpen(null)} narrow>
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
        placeholder={say("ما السبب؟ يُدوَّن السبب في السجل باسمك", "Reason (saved in the audit log under your name)")}
        aria-label={say("السبب", "Reason")}
        dir="auto"
      />
      <button
        type="button"
        className="btn bad wide"
        disabled={why.trim().length < 3 || decide.isPending}
        onClick={() => decide.mutate(true)}
      >
        {r.kind === "person" ? say("إيقاف الحساب", "Suspend account") : say("إزالتها", "Remove content")}
      </button>
      <button
        type="button"
        className="btn wide"
        disabled={why.trim().length < 3 || decide.isPending}
        onClick={() => decide.mutate(false)}
      >
        {say("إبقاؤها، لا مخالفة فيها", "Keep, no violation")}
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
        {say("كتبها ", "Written by ")}
        <Link href={`/people/${who.id}`} className="strong at">
          <bdi>{who.name}</bdi>
        </Link>
        {say("، وقد سُجّل ذلك.", ". This was recorded in the audit log.")}
      </p>
    );
  }
  return (
    <div className="stack">
      <p className="tip">
        {say(
          "وُعد صاحب السؤال بألا يُعرف اسمه. لا يُكشف الاسم إلا عند وقوع أذى، وبموافقة مشرفَين اثنين، وتُدوَّن كل خطوة في السجل.",
          "Anonymous authors are protected. An identity is revealed only in cases of harm, with the approval of two moderators, and every step is logged.",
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
            placeholder={say("ما الضرر الذي يستدعي ذلك؟", "What harm justifies this request?")}
            aria-label={say("السبب", "Reason")}
            dir="auto"
          />
          <button
            type="button"
            className="btn main wide"
            disabled={why.trim().length < 10 || request.isPending}
            onClick={() => request.mutate()}
          >
            {say("اطلب كشفه", "Request identity")}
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
            <p className="dim">{say("في انتظار موافقة مشرف آخر.", "Waiting for a second moderator to approve.")}</p>
          ) : (
            <button type="button" className="btn bad wide" onClick={() => agree.mutate()}>
              {r.opening.opened ? say("عرض الاسم", "View name") : say("أوافق، اكشفه", "Approve request")}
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
    [n.people, "على صوتنا", "Members"],
    [n.week, "نشط هذا الأسبوع", "Active this week"],
    [n.day, "نشط خلال ٢٤ ساعة", "Active in the last 24 hours"],
    [n.rooms, "مجموعة", "Groups"],
    [n.guests, "حضروا فعاليات", "Event check-ins"],
    [n.rides, "تشاركوا مشوارًا", "Shared rides"],
    [n.moments, "صورة في كتب الدفعات", "Photos in class books"],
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
      <h2>{say("الأعضاء بحسب الصفة", "Members by role")}</h2>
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
      <h2>{say("ما كُتب أسبوعيًا", "Weekly activity")}</h2>
      <table className="columns">
        <caption className="sr">{say("المنشورات والتعليقات في آخر ٨ أسابيع", "Posts and comments, last 8 weeks")}</caption>
        <tbody>
          {n.weeks.map((w) => (
            <tr key={w.week}>
              <th scope="row">{dayMonth(w.week)}</th>
              <td
                style={{ height: `${((w.posts + w.remarks) / most) * 100}%` }}
                title={say(`${w.posts} منشورًا و${w.remarks} تعليقًا`, `${w.posts} posts and ${w.remarks} comments`)}
              >
                <span>{number(w.posts + w.remarks)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dim small">
        {say("أرقام فقط. لا يمكن لأحد أن يعرف منها من فعل ماذا.", "Totals only. No individual activity can be identified.")}
      </p>
    </section>
  );
}

const ACTIONS: Record<string, [string, string]> = {
  "removed post": ["أزال منشورًا", "removed a post"],
  "removed remark": ["أزال تعليقًا", "removed a comment"],
  "removed person": ["أوقف حسابًا", "suspended an account"],
  "removed message": ["أزال رسالة", "removed a message"],
  "removed event": ["أزال فعالية", "removed an event"],
  "removed ride": ["أزال مشوارًا", "removed a ride"],
  "removed room": ["أغلق مجموعة", "closed a group"],
  "removed moment": ["أزال صورة من كتاب", "removed a photo"],
  "removed letter": ["أزال رسالة إلى دفعة", "removed a letter"],
  "restricted person": ["قيّد الكتابة مؤقتًا", "restricted a member"],
  "lifted restriction": ["رفع القيد", "lifted a restriction"],
  "let back": ["أعاد تفعيل حساب", "reinstated an account"],
  "asked to open": ["طلب كشف اسم", "requested an identity"],
  "agreed to open": ["وافق على كشف اسم", "approved an identity request"],
  "read a hidden name": ["اطّلع على اسم كُشف", "viewed a revealed identity"],
  "made moderator": ["عيّن مشرفًا", "made a moderator"],
  "no longer moderator": ["أنهى إشراف أحدهم", "removed a moderator"],
  "made official": ["جعل مجموعة رسمية", "marked a group as official"],
  "no longer official": ["أزال الصفة الرسمية", "removed official status"],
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
              `تغيّر السطر ${data.broken} أو حُذف خارج النظام.`,
              `Line ${data.broken} was changed, or one before it was taken out.`,
            )
          : say(
              "السجل سليم: كل سطر مرتبط بما قبله، ولم يُغيَّر شيء أو يُحذف.",
              "Audit log verified: every entry is linked to the one before it, and nothing was changed or removed.",
            )}
      </p>
      {data.mark && (
        <p className="dim small">
          {say("بصمة آخر سطر: ", "Fingerprint of the last entry: ")}
          <bdi className="strong">{data.mark}</bdi>.{" "}
          {say(
            "احتفظ بها في مكان آخر لتتحقق لاحقًا من أن ما سبقها لم يُكتب من جديد.",
            "Store it elsewhere to verify later that no earlier entry was rewritten.",
          )}
        </p>
      )}
      {data.lines.map((l) => {
        const words = ACTIONS[l.action];
        return (
          <div className="book-line" key={l.n}>
            <span className="dim small">{number(l.n)}</span>
            <span className="grow">
              <bdi className="strong">{l.actor?.name ?? say("شخص غادر صوتنا", "Former member")}</bdi>{" "}
              {words
                ? say(...words)
                : l.action.startsWith("kept")
                  ? say("أبقى على محتوى مُبلَّغ عنه", "kept reported content")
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
      {data.lines.length === 0 && <Empty shape="u" title={say("لا يوجد شيء في السجل بعد", "No entries yet")} />}
    </section>
  );
}

const ONLY = [
  ["all", "الكل", "All"],
  ["student", "الطلاب", "Students"],
  ["faculty", "هيئة التدريس", "Faculty"],
  ["staff", "الموظفون", "Staff"],
  ["moderators", "المشرفون", "Moderators"],
  ["restricted", "المقيّدون", "Restricted"],
] as const;

/** Every member, what they are, and what may be done when one does not keep to the rules. */
function People({ admin }: { admin: boolean }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<string>("all");
  const { data } = useAsk<Watched[]>(`/desk/people?only=${only}&q=${encodeURIComponent(q.trim())}`);
  const [open, setOpen] = useState<Watched | null>(null);
  return (
    <section className="block stack">
      <input
        className="input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={say("ابحث بالاسم", "Search members by name")}
        aria-label={say("ابحث بالاسم", "Search members by name")}
        dir="auto"
      />
      <div className="chips scroll">
        {ONLY.map(([key, ar, en]) => (
          <button type="button" className="chip" key={key} aria-pressed={only === key} onClick={() => setOnly(key)}>
            {say(ar, en)}
          </button>
        ))}
      </div>
      {!data && <Spin />}
      <div>
        {data?.map((m) => (
          <button type="button" className="person-row member" key={m.card.id} onClick={() => setOpen(m)}>
            <Avatar of={m.card} size={42} />
            <span className="grow">
              <bdi className="strong">{m.card.name}</bdi>
              <span className="dim small">{about(m.card)}</span>
            </span>
            {m.state === "suspended" ? (
              <span className="chip coral">{say("موقوف", "Suspended")}</span>
            ) : m.restricted_until ? (
              <span className="chip coral">
                {say(`مقيّد حتى ${dayMonth(m.restricted_until)}`, `Until ${dayMonth(m.restricted_until)}`)}
              </span>
            ) : m.admin ? (
              <span className="chip purple">{say("مدير", "Administrator")}</span>
            ) : m.moderator ? (
              <span className="chip purple">{say("مشرف", "Moderator")}</span>
            ) : null}
            <Icon name="caret-right" />
          </button>
        ))}
      </div>
      {data?.length === 0 && <p className="dim quiet">{say("لا توجد نتائج", "No results")}</p>}
      {open && (
        <Sheet title={open.card.name} onClose={() => setOpen(null)} narrow>
          <MemberActs of={open} admin={admin} />
        </Sheet>
      )}
    </section>
  );
}

/** A reason is asked for before anything is done, and goes into the book beside the moderator's name. */
function MemberActs({ of: m, admin }: { of: Watched; admin: boolean }) {
  const close = useClose();
  const me = useMe();
  const [what, setWhat] = useState<"1" | "7" | "30" | "suspend" | null>(null);
  const [why, setWhy] = useState("");
  const change = useDo((c: Record<string, unknown>) => ask("PUT", `/desk/people/${m.card.id}`, c), {
    done: () => {
      stale("/desk", "/people", "/search");
      toast(say("نُفِّذ، ودُوِّن في السجل", "Done and recorded in the audit log"));
      close();
    },
  });
  const held = m.state === "suspended" || m.restricted_until !== null;
  const WAYS = [
    ["1", say("إيقاف الكتابة يومًا", "Restrict posting for 1 day")],
    ["7", say("إيقاف الكتابة ٧ أيام", "Restrict posting for 7 days")],
    ["30", say("إيقاف الكتابة ٣٠ يومًا", "Restrict posting for 30 days")],
    ["suspend", say("إيقاف الحساب", "Suspend account")],
  ] as const;
  const send = () => {
    if (m.state === "suspended") change.mutate({ back: why });
    else if (held) change.mutate({ restrict: { days: 0, why } });
    else if (what === "suspend") change.mutate({ suspend: why });
    else change.mutate({ restrict: { days: Number(what), why } });
  };
  return (
    <div className="stack member-acts">
      <p className="dim small">
        {about(m.card)}
        {m.removed > 0 && ` · ${say(`${m.removed} منشورات محذوفة`, `${m.removed} removed posts`)}`}
      </p>
      <Link href={`/people/${m.card.id}`} className="btn wide">
        {say("عرض الصفحة", "View profile")}
      </Link>
      {!m.moderator && !m.admin && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {!held && (
            <div className="choices" role="radiogroup" aria-label={say("الإجراء", "Action")}>
              {WAYS.map(([key, words]) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={what === key}
                  className="choice"
                  key={key}
                  onClick={() => setWhat(key)}
                >
                  {words}
                </button>
              ))}
            </div>
          )}
          {(held || what) && (
            <>
              <label className="field">
                <span>{say("السبب، ويُدوَّن في السجل باسمك", "Reason (saved in the audit log under your name)")}</span>
                <input
                  className="input"
                  minLength={3}
                  maxLength={300}
                  required
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  dir="auto"
                />
              </label>
              <button type="submit" className={held ? "btn main wide" : "btn bad wide"} disabled={change.isPending}>
                {m.state === "suspended"
                  ? say("إعادة تفعيل الحساب", "Reinstate account")
                  : held
                    ? say("رفع القيد", "Lift restriction")
                    : say("تنفيذ", "Confirm")}
              </button>
            </>
          )}
        </form>
      )}
      {admin && m.state === "active" && m.card.id !== me.id && (
        <>
          <h2>{say("الصفة", "Role")}</h2>
          <div className="chips">
            {(["student", "assistant", "professor", "staff"] as const).map((r) => (
              <button
                type="button"
                className="chip"
                key={r}
                aria-pressed={m.card.role === r}
                onClick={() => change.mutate({ role: r })}
              >
                {roleName(r)}
              </button>
            ))}
          </div>
          {!m.admin && (
            <button type="button" className="btn wide" onClick={() => change.mutate({ moderator: !m.moderator })}>
              {m.moderator ? say("إنهاء الإشراف", "Remove as moderator") : say("تعيينه مشرفًا", "Make a moderator")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
