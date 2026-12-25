import type { Card, NoticeKind, Whom } from "@sutna/core/types";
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
import { PeoplePicker, PersonRow } from "../parts/person.tsx";
import { Spin, Switch } from "../ui/bits.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { Radios } from "../ui/radios.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";
import { Tokens } from "./edit.tsx";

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
    case "data":
      return <Data />;
    case "close":
      return <CloseFriends />;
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
        <Way to="/settings/privacy" icon="lock-simple" title={say("الخصوصية والأمان", "Privacy and safety")}>
          {say("من يراك، ومن يراسلك ويعلّق عندك", "Who can see you, message you and comment")}
        </Way>
        <Way to="/settings/close" icon="star" title={say("الأصدقاء المقربون", "Close friends")} />
        <Way to="/settings/data" icon="fingerprint" title={say("بياناتك", "Your data")}>
          {say("ما نحفظه، ونسخة منه، وحذف الحساب", "What is kept, a copy of it, and account deletion")}
        </Way>
        <Way to="/settings/sessions" icon="device-mobile" title={say("الأجهزة المسجَّل دخولها", "Active sessions")} />
        <Way to="/settings/blocked" icon="prohibit" title={say("المحظورون والمكتومون", "Blocked and muted")} />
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
  ["المتابعة وطلباتها", "Followers and requests", ["follow", "follow-ask", "follow-yes"]],
  ["الإعجاب بقصصي", "Likes on my stories", ["story-love"]],
  ["إعلانات المجموعات", "Group announcements", ["room-post"]],
  ["دعوات وطلبات المجموعات", "Group invitations and requests", ["room-invited", "room-asked", "room-in"]],
  ["فعاليات جديدة", "New events", ["event-new"]],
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
          {say("إلغاء فعالية تنوي حضورها يصلك دائمًا.", "You'll always be notified when an event you're going to is cancelled.")}
        </p>
      </section>
    </>
  );
}

const WHOM: { value: Whom; ar: string; en: string }[] = [
  { value: "everyone", ar: "كل أفراد الجامعة", en: "Everyone at the university" },
  { value: "followed", ar: "من أتابعهم فقط", en: "Only people I follow" },
  { value: "nobody", ar: "لا أحد", en: "No one" },
];

/** Who may reach a person, and how. Each change is kept at once. */
function Privacy() {
  const me = useMe();
  const [now, setNow] = useState({
    private: me.private,
    receipts: me.receipts,
    may_message: me.may_message,
    may_remark: me.may_remark,
    may_mention: me.may_mention,
    unwelcome: me.unwelcome,
  });
  const save = useDo((change: Partial<typeof now>) => ask("PATCH", "/me", change), { done: () => stale("/me", "/people") });
  const set = (change: Partial<typeof now>) => {
    setNow((n) => ({ ...n, ...change }));
    save.mutate(change);
  };
  const choose = (key: "may_message" | "may_remark" | "may_mention", icon: IconName, title: string, help: string) => (
    <label className="choose">
      <Icon name={icon} />
      <span className="grow">
        <span className="strong">{title}</span>
        <small className="dim small">{help}</small>
      </span>
      <select value={now[key]} onChange={(e) => set({ [key]: e.target.value as Whom })}>
        {WHOM.map((w) => (
          <option key={w.value} value={w.value}>
            {say(w.ar, w.en)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <Top title={say("الخصوصية والأمان", "Privacy and safety")} />
      <section className="block">
        <Switch
          label={say("حساب خاص", "Private account")}
          help={say(
            "لا يرى منشوراتك وقصصك إلا من تقبل متابعته. تبقى منشورات المجموعات لأعضائها.",
            "Only followers you approve see your posts and stories. Group posts stay visible to their members.",
          )}
          on={now.private}
          set={(on) => set({ private: on })}
        />
        <Switch
          label={say("إظهار قراءة الرسائل", "Read receipts")}
          help={say("يعرف من يراسلك أنك قرأت رسالته", "People you talk to can see when you've read their messages")}
          on={now.receipts}
          set={(on) => set({ receipts: on })}
        />
      </section>
      <section className="block">
        <h2>{say("من يصل إليك", "Who can reach you")}</h2>
        {choose(
          "may_message",
          "chat-circle-dots",
          say("بدء محادثة معك", "Message you first"),
          say(
            "من لا تتابعه يرسل رسالة نصية واحدة حتى تقبل",
            "Someone you don't follow can send one text message until you accept",
          ),
        )}
        {choose(
          "may_remark",
          "chat-circle",
          say("التعليق على منشوراتك", "Comment on your posts"),
          say("ويمكنك دائمًا إزالة أي تعليق من منشورك", "You can always remove any comment from your post"),
        )}
        {choose(
          "may_mention",
          "hash",
          say("الإشارة إليك", "Mention you"),
          say("من غيرهم لا يصلك منه إشعار", "Others won't trigger a notification"),
        )}
      </section>
      <section className="block stack">
        <h2>{say("كلمات لا أريدها في التعليقات", "Words I don't want in comments")}</h2>
        <p className="dim small">
          {say(
            "الشتائم والتهديد ممنوعة في صوتنا كله. أضف هنا ما يضايقك أنت، ولن يُقبل تعليق يتضمنه عندك. لا يرى القائمة أحد غيرك.",
            "Insults and threats are already blocked everywhere. Add words that bother you, and comments containing them won't be accepted on your posts. Only you can see this list.",
          )}
        </p>
        <Tokens
          of={now.unwelcome}
          set={(to) => set({ unwelcome: to })}
          most={60}
          label={say("كلمة", "Word")}
          placeholder={say("اكتب كلمة ثم اضغط Enter", "Type a word and press Enter")}
        />
      </section>
      <section className="block way-list">
        <Way to="/settings/close" icon="star" title={say("الأصدقاء المقربون", "Close friends")} />
        <Way to="/settings/blocked" icon="prohibit" title={say("المحظورون والمكتومون", "Blocked and muted")} />
        <Way to="/about" icon="shield-check" title={say("ميثاق صوتنا", "Community guidelines")} />
      </section>
    </>
  );
}

/** The few that a story may be kept to. Nobody is told. */
function CloseFriends() {
  const { data } = useAsk<Card[]>("/me/close");
  const [adding, setAdding] = useState<Card[]>([]);
  const change = useDo(({ id, on }: { id: string; on: boolean }) => ask(on ? "PUT" : "DELETE", `/people/${id}/close`), {
    done: () => stale("/me/close", "/people/"),
  });
  return (
    <>
      <Top title={say("الأصدقاء المقربون", "Close friends")} />
      <section className="block stack">
        <p className="dim small">
          {say(
            "انشر قصة لهم وحدهم. لا يعرف أحد أنه في القائمة أو أُزيل منها.",
            "Share stories with just them. No one is told they were added or removed.",
          )}
        </p>
        {!data && <Spin />}
        {data?.map((c) => (
          <PersonRow
            of={c}
            key={c.id}
            end={
              <button type="button" className="btn little" onClick={() => change.mutate({ id: c.id, on: false })}>
                {say("إزالة", "Remove")}
              </button>
            }
          />
        ))}
        <h2>{say("إضافة", "Add")}</h2>
        <PeoplePicker
          chosen={adding}
          set={(to) => {
            const fresh = to.find((c) => !data?.some((d) => d.id === c.id));
            setAdding([]);
            if (fresh) change.mutate({ id: fresh.id, on: true });
          }}
        />
      </section>
    </>
  );
}

function Data() {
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
    [
      "envelope-simple",
      "بريدك الجامعي لا يظهر لأي عضو. يراه المشرفون وحدهم للتحقق من هوية صاحب الحساب، ويُدوَّن اطلاعهم في السجل.",
      "Members never see your university email. Only moderators can, to know who is behind an account, and it is recorded when they look.",
    ],
    [
      "map-pin",
      "نزيل من كل صورة ترفعها بيانات الموقع والهاتف.",
      "Location and device details are removed from every photo you upload.",
    ],
    [
      "shield-check",
      "ما يُمنع قبل إرساله لا يُحفظ في أي مكان. يُحفظ عدد المرات فقط، ليعرف المشرفون من يكرر الإساءة.",
      "Text that is stopped before sending is never stored. Only the number of attempts is kept, so moderators can spot repeated abuse.",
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
      <Top title={say("بياناتك", "Your data")} />
      <section className="block stack">
        {FACTS.map(([icon, ar, en]) => (
          <p className="row start" key={en}>
            <Icon name={icon} />
            <span>{say(ar, en)}</span>
          </p>
        ))}
      </section>
      <section className="block stack">
        <h2>{say("بياناتك ملك لك", "It belongs to you")}</h2>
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
  const { data: muted } = useAsk<Card[]>("/me/mutes");
  const hear = useDo((id: string) => ask("DELETE", `/people/${id}/mute`), { done: () => stale("/") });
  const free = useDo((id: string) => ask("DELETE", `/people/${id}/block`), { done: () => stale("/") });
  return (
    <>
      <Top title={say("المحظورون والمكتومون", "Blocked and muted")} />
      <section className="block">
        <h2>{say("المحظورون", "Blocked accounts")}</h2>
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
        {data?.length === 0 && <p className="dim quiet">{say("لا أحد", "No one")}</p>}
      </section>
      <section className="block">
        <h2>{say("المكتومون", "Muted accounts")}</h2>
        {muted?.map((c) => (
          <PersonRow
            of={c}
            key={c.id}
            end={
              <button type="button" className="btn little" onClick={() => hear.mutate(c.id)}>
                {say("إلغاء الكتم", "Unmute")}
              </button>
            }
          />
        ))}
        {muted?.length === 0 && <p className="dim quiet">{say("لا أحد", "No one")}</p>}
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
            "يُحذف فورًا: صفحتك ومنشوراتك وتعليقاتك وقصصك، وكل صورة رفعتها، بما فيها صور كتاب الدفعة.",
            "Deleted immediately: your profile, posts, comments, stories and every photo you uploaded, including class book photos.",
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
