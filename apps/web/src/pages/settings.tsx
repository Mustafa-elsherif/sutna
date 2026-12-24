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
        <div className="row wrap">
          <Icon name="moon" />
          <span className="grow strong">{say("الشكل", "Look")}</span>
          <Radios
            label={say("الشكل", "Look")}
            value={look}
            set={pick}
            of={[
              { value: "light", label: say("فاتح", "Light"), icon: "sun" },
              { value: "dark", label: say("غامق", "Dark"), icon: "moon" },
              { value: "auto", label: say("زي الجهاز", "Like the device"), icon: "circle-half" },
            ]}
          />
        </div>
      </section>
      <section className="block way-list">
        <Way to="/card" icon="identification-card" title={say("كارتي", "My card")} />
        <Way to="/saved" icon="bookmark-simple" title={say("اللي حفظته", "What you saved")} />
        <Way to="/settings/notices" icon="bell" title={say("الإشعارات", "Notifications")}>
          {say("إيه اللي يوصلك، وإيه لأ", "What reaches you, and what does not")}
        </Way>
        <Way to="/settings/privacy" icon="fingerprint" title={say("الخصوصية وبياناتك", "Privacy and your data")}>
          {say("مين يشوف إيه، ونسخة من كل حاجة عنك", "Who sees what, and a copy of everything about you")}
        </Way>
        <Way to="/settings/sessions" icon="device-mobile" title={say("الأجهزة المفتوحة", "Signed-in devices")} />
        <Way to="/settings/blocked" icon="prohibit" title={say("اللي حظرتهم", "Blocked people")} />
        {watches(me) && <Way to="/desk" icon="shield-check" title={say("مكتب المشرفين", "The moderators' desk")} />}
        <Way to="/about" icon="info" title={say("عن صوتنا", "About Sutna")} />
      </section>
      <section className="block">
        <button type="button" className="btn wide" onClick={() => void reach().leave().then(goOut)}>
          <Icon name="sign-out" />
          {__DEMO__ ? say("ادخل كحد تاني", "Come in as someone else") : say("اخرج من حسابك", "Sign out")}
        </button>
      </section>
    </>
  );
}

const GROUPS: [string, string, NoticeKind[]][] = [
  ["تفاعل مع اللي بكتبه", "Reactions to what I write", ["cheer", "remark-cheer", "moment-love"]],
  ["تعليقات وردود", "Comments and replies", ["remark", "reply", "answer"]],
  ["حد ذكرني أو شكرني", "Mentions and thanks", ["mention", "thanks"]],
  ["متابعين جداد", "New followers", ["follow"]],
  ["تنبيهات المجموعات", "Announcements in my rooms", ["room-post"]],
  ["دعوات وطلبات المجموعات", "Invitations and requests", ["room-invited", "room-asked", "room-in"]],
  ["فعاليات جديدة", "New events", ["event-new"]],
  ["رسايل من الماضي", "Letters from the past", ["letter-open"]],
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
              "المتصفح مانع الإشعارات. اسمح بيها من إعداداته.",
              "The browser does not allow notifications. Allow them in its settings.",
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
            label={say("كلمني والموقع مقفول", "Call me when Sutna is closed")}
            help={say("على الجهاز ده بس", "On this device only")}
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
            "إلغاء فعالية رايحها أو مشوار راكبه بيوصلك دايما.",
            "You are always told when an event or a ride of yours is called off.",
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
      "باسوردك عند مايكروسوفت والجامعة. إحنا مبنشوفوش.",
      "Your password stays with Microsoft and the university. We never see it.",
    ],
    ["envelope-simple", "إيميلك مش بيبان لحد.", "Your address is shown to nobody."],
    [
      "map-pin",
      "أي صورة بترفعها بنشيل منها المكان وبيانات الموبايل.",
      "From every picture you add we remove where it was taken and what took it.",
    ],
    [
      "eye-slash",
      "السؤال من غير اسم بيفضل من غير اسم، إلا لو فيه أذى واتفق مشرفين اتنين، وبيتسجل عليهم.",
      "A question without a name stays so, unless there is harm and two moderators agree, and that is written down.",
    ],
    [
      "chat-circle-dots",
      "الرسايل محدش بيقراها غير اللي فيها. لو حد بلّغ عن رسالة، المشرف بيشوف الرسالة دي بس.",
      "Messages are read only by those in them. When one is reported, the moderator sees that one alone.",
    ],
    [
      "info",
      "المسؤول عن السيرفر يقدر تقنيا يفتح قاعدة البيانات، زي أي موقع. الكلام اللي ميتقالش غير لواحد مكانه مش هنا.",
      "Whoever runs the server could, technically, open its database, as with any site. What may be told to one person only does not belong here.",
    ],
    ["prohibit", "مفيش إعلانات، ومفيش حد بياخد بياناتك.", "There are no ads, and your data goes to nobody."],
  ];
  return (
    <>
      <Top title={say("الخصوصية وبياناتك", "Privacy and your data")} />
      <section className="block stack">
        {FACTS.map(([icon, ar, en]) => (
          <p className="row start" key={en}>
            <Icon name={icon} />
            <span>{say(ar, en)}</span>
          </p>
        ))}
      </section>
      <section className="block stack">
        <h2>{say("بياناتك ليك", "Your data is yours")}</h2>
        <button type="button" className="btn wide" onClick={() => void take()} disabled={busy}>
          <Icon name="download-simple" />
          {say("نزّل نسخة من كل حاجة عنك", "Download everything about you")}
        </button>
        <Link href="/settings/leave" className="btn bad wide">
          {say("امسح حسابي", "Delete my account")}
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
      <span className="dim"> · {say("اعرضه", "show")}</span>
    </button>
  );
}

function Sessions() {
  const { data } = useAsk<Session[]>("/me/sessions");
  const end = useDo((id: string) => ask("DELETE", `/me/sessions/${id}`), { done: () => stale("/me/sessions") });
  return (
    <>
      <Top title={say("الأجهزة المفتوحة", "Signed-in devices")} />
      <section className="block">
        {!data && <Spin />}
        {data?.map((s) => (
          <div className="way" key={s.id}>
            <Icon name="device-mobile" />
            <span className="grow">
              <span className="strong ltr">{s.device}</span>
              <span className="dim small block">{s.here ? say("الجهاز ده", "This device") : ago(s.used_at)}</span>
            </span>
            {!s.here && (
              <button type="button" className="btn bad little" onClick={() => end.mutate(s.id)}>
                {say("اقفله", "End")}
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
      <Top title={say("اللي حظرتهم", "Blocked people")} />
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
        {data?.length === 0 && <Empty shape="u" title={say("محدش", "Nobody")} />}
      </section>
    </>
  );
}

function LeaveSutna() {
  const words = say("امسح حسابي", "delete my account");
  const [typed, setTyped] = useState("");
  const leave = useDo(() => ask("DELETE", "/me", { sure: typed.trim() }), { done: () => void goOut() });
  return (
    <>
      <Top title={say("امسح حسابي", "Delete my account")} />
      <form
        className="block stack roomy"
        onSubmit={(e) => {
          e.preventDefault();
          leave.mutate();
        }}
      >
        <p>
          {say(
            "هيتمسح على طول: صفحتك، بوستاتك، تعليقاتك، أسئلتك اللي من غير اسم، وكل صورة رفعتها، اللي في كتاب الدفعة كمان.",
            "Deleted at once: your page, your posts, your comments, your questions without a name, and every picture you added, those in the class book too.",
          )}
        </p>
        <p>
          {say(
            "هيفضل، من غير اسمك: الرسايل اللي بعتها لناس عندهم، ومفيش حاجة غيرها.",
            "What stays, without your name: messages that others received from you, and nothing else.",
          )}
        </p>
        <p className="strong">{say("ومش بنقدر نرجعه.", "It cannot be brought back.")}</p>
        <label className="field">
          <span>
            {say("اكتب: ", "Type: ")}
            {words}
          </span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} dir="auto" autoComplete="off" />
        </label>
        <button type="submit" className="btn bad wide" disabled={typed.trim() !== words || leave.isPending}>
          {say("امسحه", "Delete it")}
        </button>
      </form>
    </>
  );
}
