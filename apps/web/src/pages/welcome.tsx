import type { Card } from "@sutna/core/types";
import { useEffect, useState } from "react";
import { answers, ask, reach, tellTrouble } from "../lib/api.ts";
import { about } from "../lib/places.ts";
import { languageNow, say, speak } from "../lib/say.ts";
import { redraw } from "../lib/redraw.ts";
import { Avatar, Faces } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { Mark } from "../ui/mark.tsx";

const TROUBLE: Record<string, [string, string]> = {
  "not-ours": [
    "هذا الحساب ليس من حسابات الجامعة. سجّل الدخول ببريدك الجامعي.",
    "That is not a university account. Sign in with your university address.",
  ],
  again: ["لم يكتمل تسجيل الدخول. حاول مرة أخرى.", "The sign-in did not finish. Try again."],
};

/** Real photos of the kind of day a university has, inside the three shapes of its mark. */
function Shapes() {
  return (
    <svg className="welcome-shapes" viewBox="0 0 208 208" aria-hidden>
      <defs>
        <clipPath id="in-s">
          <path d="M50 0A50 50 0 0 0 0 50V72H36V98A50 50 0 0 0 100 50V32H66V3A50 50 0 0 0 50 0Z" />
        </clipPath>
        <clipPath id="in-u">
          <path transform="translate(104)" d="M0 21 36 0V28Q50 33 64 28V0L100 21V50A50 50 0 0 1 0 50Z" />
        </clipPath>
        <clipPath id="in-t">
          <path transform="translate(104 104)" d="M0 50A50 50 0 0 1 100 50V70H64V97Q50 101 36 97V70H0Z" />
        </clipPath>
      </defs>
      <image href="welcome/s.webp" width="100" height="100" preserveAspectRatio="xMidYMid slice" clipPath="url(#in-s)" />
      <image href="welcome/u.webp" x="104" width="100" height="100" preserveAspectRatio="xMidYMid slice" clipPath="url(#in-u)" />
      <image
        href="welcome/t.webp"
        x="104"
        y="104"
        width="100"
        height="100"
        preserveAspectRatio="xMidYMid slice"
        clipPath="url(#in-t)"
      />
      {/* The place that the mark leaves empty is where someone speaks. */}
      <path d="M50 108A46 46 0 0 1 96 154V200H50A46 46 0 0 1 50 108Z" fill="var(--purple)" />
      <g strokeWidth="11" strokeLinecap="round" fill="none">
        <path className="voice one" d="M30 146V162" stroke="#fff" />
        <path className="voice two" d="M50 134V174" stroke="#f08d72" />
        <path className="voice three" d="M70 142V166" stroke="#63c3d3" />
      </g>
    </svg>
  );
}

export function Welcome({ demo }: { demo: boolean }) {
  const [door] = useState(() => new URLSearchParams(location.search).get("door"));
  const [cast, setCast] = useState<(Card & { headline: string })[]>([]);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (demo) ask<(Card & { headline: string })[]>("GET", "/session/cast").then(setCast, tellTrouble);
  }, [demo]);
  const enterAs = async (person: string) => {
    setBusy(true);
    try {
      await ask("POST", "/session/demo", { person });
      await answers.resetQueries();
    } catch (e) {
      tellTrouble(e);
      setBusy(false);
    }
  };
  const trouble = door ? (TROUBLE[door] ?? TROUBLE.again) : null;
  return (
    <main className="welcome">
      <button
        type="button"
        className="welcome-language"
        lang={languageNow() === "ar" ? "en" : "ar"}
        onClick={() => {
          speak(languageNow() === "ar" ? "en" : "ar");
          // The invented people speak the visitor's language, so the demo begins again.
          if (__DEMO__) location.reload();
          else redraw();
        }}
      >
        {languageNow() === "ar" ? "English" : "عربي"}
      </button>
      <Shapes />
      <section className="welcome-words">
        <p className="wordmark">
          <Mark size={38} />
          {say("صوتنا", "Sutna")}
        </p>
        <h1>{say("الجامعة أكثر من محاضرات", "Your university community, in one place")}</h1>
        <p className="welcome-lead">
          {say(
            "دفعتك وناديك ومشاويرك وأسئلتك، وصور ستعود إليها بعد عشر سنوات. كل ذلك في مكان واحد، لأسرة الجامعة وحدها.",
            "Your classes, clubs, events, questions and memories in one private place, for members of the university only.",
          )}
        </p>
        {trouble && (
          <p className="tip coral" role="alert">
            {say(...(trouble as [string, string]))}
          </p>
        )}
        {demo ? (
          <>
            <h2>{say("هذه نسخة تجريبية. ادخل بصفة أحدهم:", "This is a demo. Sign in as one of them:")}</h2>
            <div className="cast">
              {cast.slice(0, all ? undefined : 4).map((c) => (
                <button type="button" key={c.id} onClick={() => void enterAs(c.id)} disabled={busy}>
                  <Avatar of={c} size={52} />
                  <span className="grow">
                    <bdi className="strong">{c.name}</bdi>
                    <span className="dim small block">{about(c)}</span>
                  </span>
                  <Icon name="caret-right" />
                </button>
              ))}
              {!all && cast.length > 4 && (
                <button type="button" className="rest" onClick={() => setAll(true)}>
                  <Faces of={cast.slice(4, 9)} size={34} />
                  <span className="grow strong">
                    {say(`أو أي من الأعضاء الآخرين (${cast.length - 4})`, `Or choose from ${cast.length - 4} more`)}
                  </span>
                  <Icon name="caret-down" />
                </button>
              )}
            </div>
            <p className="dim small">
              {__DEMO__
                ? say(
                    "جميع الأشخاص والمنشورات هنا من نسج الخيال. كل شيء يعمل فعلًا، لكن داخل جهازك: لا يُرسَل شيء إلى أحد، ويُمحى كل شيء عند إغلاق الصفحة.",
                    "All people and posts here are fictional. Everything runs on your device: nothing is sent anywhere, and closing the page erases it.",
                  )
                : say("كل الأشخاص والمحتوى هنا من نسج الخيال.", "All people and posts here are fictional.")}
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn main wide enter"
              onClick={() => reach().enter(location.pathname + location.search)}
            >
              <Icon name="envelope-simple" full />
              {say("ادخل بحساب الجامعة", "Sign in with your university account")}
            </button>
            <p className="dim small">
              {say(
                "بحساب Outlook نفسه. تُدخل كلمة المرور لدى مايكروسوفت، ولا يطّلع عليها صوتنا.",
                "Use your university Outlook account. You sign in with Microsoft, and Sutna never sees your password.",
              )}
            </p>
          </>
        )}
        <footer className="welcome-foot">
          <img
            src="brand/university.svg"
            alt={say("جامعة السويدي للتكنولوجيا", "SU Tech, ElSewedy University")}
            width="150"
            height="58"
            className="for-light"
          />
          <img src="brand/university-white.svg" alt="" width="150" height="58" className="for-dark" />
          <p className="dim small">
            {say(
              "أنشأه طالب لجامعته. ليس خدمة رسمية من الجامعة بعد.",
              "Built by a student for his university. Not an official university service yet.",
            )}
          </p>
        </footer>
      </section>
    </main>
  );
}
