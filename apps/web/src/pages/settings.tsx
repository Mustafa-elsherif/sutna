import type { NoticeKind } from "@sutna/core/types";
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "wouter";
import { ask, reach, stale, tellTrouble, useAsk, useDo } from "../lib/api.ts";
import { type Look, lookNow, wear } from "../lib/look.ts";
import { useMe, watches } from "../lib/me.tsx";
import { goOut } from "../lib/out.ts";
import { callMe, canBeCalled, doNotCall, isCalled } from "../lib/push.ts";
import { type Language, languageNow, say, speak } from "../lib/say.ts";
import { download } from "../lib/share.ts";
import { ago } from "../lib/time.ts";
import { redraw } from "../lib/redraw.ts";
import { PersonRow } from "../parts/person.tsx";
import { Empty, Spin, Switch } from "../ui/bits.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { Radios } from "../ui/radios.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";

const Way = ({ to, icon, title, children }: { to: string; icon: IconName; title: string; children?: ReactNode }) => (
  <Link href={to} className="way">
    <Icon name={icon} />
    <span className="grow">
      <span className="strong">{title}</span>
      {children && <span className="dim small block">{children}</span>}
    </span>
    <Icon name="caret-right" />
  </Link>
);

export function Settings({ part }: { part?: string }) {
  switch (part) {
    case "notices":
      return <NoticeSettings />;
    case "privacy":
      return <Privacy />;
    case "sessions":
      return <Sessions />;
    case "blocked":
      return <Blocked />;
    case "leave":
      return <LeaveSutna />;
    default:
      return <All />;
  }
}

function All() {
  const me = useMe();
  const [look, setLook] = useState(lookNow);
  const pick = (to: Look) => {
    wear(to);
    setLook(to);
  };
  const talk = (to: Language) => {
    speak(to);
    void ask("PATCH", "/me", { language: to }).catch(tellTrouble);
    redraw();
  };
  return (
    <>
      <Top title={say("الإعدادات", "Settings")} />
      <section className="block">
        <PersonRow of={me} note={<Hidden value={me.email} />} />
      </section>
      <section className="block stack">
        <div className="row">
          <Icon name="translate" />
          <span className="grow strong">{say("اللغة", "Language")}</span>
          <Radios
            label={say("اللغة", "Language")}
            value={languageNow()}
            set={talk}
            of={[
              { value: "ar", label: "عربي", lang: "ar" },
              { value: "en", label: "English", lang: "en" },
            ]}
          />
        </div>
        <div className="row look">
          <Icon name="moon" />
          <span className="grow strong">{say("الشكل", "Appearance")}</span>
          <Radios
            label={say("الشكل", "Appearance")}
            value={look}
            set={pick}
            of={[
              { value: "light", label: say("فاتح", "Light"), icon: "sun" },
              { value: "dark", label: say("داكن", "Dark"), icon: "moon" },
              { value: "auto", label: say("حسب إعداد الجهاز", "System"), icon: "circle-half" },
            ]}
          />
        </div>
      </section>
      <section className="block way-list">
        <Way to="/card" icon="identification-card" title={say("بطاقتي", "My card")} />
        <Way to="/saved" icon="bookmark-simple" title={say("ما حفظته", "Saved")} />
        <Way to="/settings/notices" icon="bell" title={say("الإشعارات", "Notifications")}>
          {say("ما يصلك وما لا يصلك", "Choose what you're notified about")}
        </Way>
        <Way to="/settings/privacy" icon="fingerprint" title={say("الخصوصية وبياناتك", "Privacy and data")}>
          {say("من يرى ماذا، ونسخة من كل بياناتك", "Visibility, data export and account deletion")}
        </Way>
        <Way to="/settings/sessions" icon="device-mobile" title={say("الأجهزة المسجَّل دخولها", "Active sessions")} />
        <Way to="/settings/blocked" icon="prohibit" title={say("المحظورون", "Blocked accounts")} />
        {watches(me) && <Way to="/desk" icon="shield-check" title={say("مكتب المشرفين", "Moderation")} />}
        <Way to="/about" icon="info" title={say("عن صوتنا", "About Sutna")} />
      </section>
      <section className="block">
        <button type="button" className="btn wide" onClick={() => void reach().leave().then(goOut)}>
          <Icon name="sign-out" />
          {__DEMO__ ? say("الدخول بحساب آخر", "Switch account") : say("تسجيل الخروج", "Log out")}
        </button>
      </section>
    </>
  );
}

const GROUPS: [string, string, NoticeKind[]][] = [
  ["التفاعل مع منشوراتي", "Reactions to my posts", ["cheer", "remark-cheer", "moment-love"]],
  ["تعليقات وردود", "Comments and replies", ["remark", "reply", "answer"]],
  ["الإشارات والشكر", "Mentions and thanks", ["mention", "thanks"]],
  ["متابعون جدد", "New followers", ["follow"]],
  ["إعلانات المجموعات", "Group announcements", ["room-post"]],
  ["دعوات وطلبات المجموعات", "Group invitations and requests", ["room-invited", "room-asked", "room-in"]],
  ["فعاليات جديدة", "New events", ["event-new"]],
  ["رسائل من الماضي", "Letters from the past", ["letter-open"]],
];

function NoticeSettings() {
  const me = useMe();
  const [quiet, setQuiet] = useState(new Set(me.quiet));
  const [called, setCalled] = useState(false);
  useEffect(() => void isCalled().then(setCalled), []);
  const save = useDo((to: string[]) => ask("PATCH", "/me", { quiet: to }), { done: () => stale("/me") });
  const turn = (kinds: NoticeKind[], on: boolean) => {
    const next = new Set(quiet);
    for (const k of kinds) {
      if (on) next.delete(k);
      else next.add(k);
    }
    setQuiet(next);
    save.mutate([...next]);
  };
  const call = async (on: boolean) => {
    try {
      if (on) {
        const yes = await callMe();
        setCalled(yes);
        if (!yes)
          toast(
            say(
              "المتصفح يمنع الإشعارات. اسمح بها من إعداداته.",
              "Notifications are blocked. Allow them in your browser settings.",
            ),
          );
      } else {
        await doNotCall();
        setCalled(false);
      }
    } catch (e) {
      tellTrouble(e);
    }
  };
  return (
    <>
      <Top title={say("الإشعارات", "Notifications")} />
      {canBeCalled() && (
        <section className="block">
          <Switch
            label={say("نبّهني والتطبيق مغلق", "Push notifications")}
            help={say("على هذا الجهاز فقط", "On this device only")}
            on={called}
            set={(on) => void call(on)}
          />
        </section>
      )}
      <section className="block">
        {GROUPS.map(([ar, en, kinds]) => (
          <Switch key={en} label={say(ar, en)} on={kinds.some((k) => !quiet.has(k))} set={(on) => turn(kinds, on)} />
        ))}
        <p className="dim small">
          {say(
            "إلغاء فعالية أو مشوار سجّلت فيه يصلك دائمًا.",
            "You'll always be notified when an event or ride you joined is cancelled.",
          )}
        </p>
      </section>
    </>
  );
}

function Privacy() {
  const [busy, setBusy] = useState(false);
  const take = async () => {
    setBusy(true);
    try {
      download("sutna.json", "application/json", JSON.stringify(await ask("GET", "/me/everything"), null, 2));
    } catch (e) {
      tellTrouble(e);
    } finally {
      setBusy(false);
    }
  };
  const FACTS: [IconName, string, string][] = [
    [
      "lock-simple",
      "كلمة مرورك لدى مايكروسوفت والجامعة، ولا يطّلع عليها صوتنا.",
      "Your password stays with Microsoft and the university. Sutna never sees it.",
    ],
    ["envelope-simple", "بريدك الجامعي لا يظهر لأحد من المستخدمين.", "Your university email is never shown to other members."],
    [
      "map-pin",
      "نزيل من كل صورة ترفعها بيانات الموقع والهاتف.",
      "Location and device details are removed from every photo you upload.",
    ],
    [
      "eye-slash",
      "يبقى السؤال دون اسم إلا عند وقوع أذى واتفاق مشرفَين اثنين، ويُدوَّن ذلك باسميهما.",
      "Anonymous questions stay anonymous. An identity is revealed only in cases of harm, with two moderators' approval, and it is always logged.",
    ],
    [
      "chat-circle-dots",
      "لا يقرأ الرسائل إلا أطرافها. وعند الإبلاغ عن رسالة، يرى المشرف تلك الرسالة وحدها.",
      "Only the people in a conversation can read it. If a message is reported, moderators see that message only.",
    ],
    [
      "info",
      "يستطيع مسؤول الخادم تقنيًا الوصول إلى قاعدة البيانات، كما في أي موقع. فلا تكتب هنا ما هو بالغ السرية.",
      "As with any service, the server administrator has technical access to the database. Please don't share highly confidential information here.",
    ],
    ["prohibit", "لا إعلانات، ولا تُمنح بياناتك لأي جهة.", "No ads. Your data is never shared or sold."],
  ];
  return (
    <>
      <Top title={say("الخصوصية وبياناتك", "Privacy and data")} />
      <section className="block stack">
        {FACTS.map(([icon, ar, en]) => (
          <p className="row start" key={en}>
            <Icon name={icon} />
            <span>{say(ar, en)}</span>
          </p>
        ))}
      </section>
      <section className="block stack">
        <h2>{say("بياناتك ملك لك", "Your data")}</h2>
        <button type="button" className="btn wide" onClick={() => void take()} disabled={busy}>
          <Icon name="download-simple" />
          {say("تنزيل نسخة من كل بياناتك", "Download your data")}
        </button>
        <Link href="/settings/leave" className="btn bad wide">
          {say("حذف حسابي", "Delete my account")}
        </Link>
      </section>
    </>
  );
}

interface Session {
  id: string;
  device: string;
  used_at: string;
  here: boolean;
}
/** The university address, covered until its owner asks to see it. Nobody else is ever shown it, so
 * this is only for the person next to you on the bus. */
function Hidden({ value }: { value: string }) {
  const [shown, show] = useState(false);
  const [at = "", host = ""] = value.split("@");
  if (shown) return <span className="ltr">{value}</span>;
  return (
    <button type="button" className="as-text ltr" onClick={() => show(true)}>
      {at.slice(0, 2)}
      {"•".repeat(Math.max(3, at.length - 2))}@{host}
      <span className="dim"> · {say("إظهاره", "show")}</span>
    </button>
  );
}

function Sessions() {
  const { data } = useAsk<Session[]>("/me/sessions");
  const end = useDo((id: string) => ask("DELETE", `/me/sessions/${id}`), { done: () => stale("/me/sessions") });
  return (
    <>
      <Top title={say("الأجهزة المسجَّل دخولها", "Active sessions")} />
      <section className="block">
        {!data && <Spin />}
        {data?.map((s) => (
          <div className="way" key={s.id}>
            <Icon name="device-mobile" />
            <span className="grow">
              <span className="strong ltr">{s.device}</span>
              <span className="dim small block">{s.here ? say("هذا الجهاز", "This device") : ago(s.used_at)}</span>
            </span>
            {!s.here && (
              <button type="button" className="btn bad little" onClick={() => end.mutate(s.id)}>
                {say("إنهاء", "Log out")}
              </button>
            )}
          </div>
        ))}
      </section>
    </>
  );
}

function Blocked() {
  const { data } = useAsk<{ id: string; name: string }[]>("/me/blocks");
  const free = useDo((id: string) => ask("DELETE", `/people/${id}/block`), { done: () => stale("/") });
  return (
    <>
      <Top title={say("المحظورون", "Blocked accounts")} />
      <section className="block">
        {!data && <Spin />}
        {data?.map((p) => (
          <div className="way" key={p.id}>
            <Icon name="user-circle" />
            <bdi className="grow strong">{p.name}</bdi>
            <button type="button" className="btn little" onClick={() => free.mutate(p.id)}>
              {say("فك الحظر", "Unblock")}
            </button>
          </div>
        ))}
        {data?.length === 0 && <Empty shape="u" title={say("لا أحد", "No one")} />}
      </section>
    </>
  );
}

function LeaveSutna() {
  const words = say("حذف حسابي", "delete my account");
  const [typed, setTyped] = useState("");
  const leave = useDo(() => ask("DELETE", "/me", { sure: typed.trim() }), { done: () => void goOut() });
  return (
    <>
      <Top title={say("حذف حسابي", "Delete my account")} />
      <form
        className="block stack roomy"
        onSubmit={(e) => {
          e.preventDefault();
          leave.mutate();
        }}
      >
        <p>
          {say(
            "يُحذف فورًا: صفحتك ومنشوراتك وتعليقاتك وأسئلتك التي دون اسم، وكل صورة رفعتها، بما فيها صور كتاب الدفعة.",
            "Deleted immediately: your profile, posts, comments, anonymous questions and every photo you uploaded, including class book photos.",
          )}
        </p>
        <p>
          {say(
            "يبقى دون اسمك: الرسائل التي أرسلتها إلى آخرين، ولا شيء غيرها.",
            "Messages you sent to others stay in their inbox without your name.",
          )}
        </p>
        <p className="strong">{say("لا يمكن التراجع عن هذا الإجراء.", "This cannot be undone.")}</p>
        <label className="field">
          <span>
            {say("اكتب: ", "Type: ")}
            {words}
          </span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} dir="auto" autoComplete="off" />
        </label>
        <button type="submit" className="btn bad wide" disabled={typed.trim() !== words || leave.isPending}>
          {say("حذفه", "Delete")}
        </button>
      </form>
    </>
  );
}
