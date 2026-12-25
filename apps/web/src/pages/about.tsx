import { say } from "../lib/say.ts";
import { Mark } from "../ui/mark.tsx";
import { Top } from "../ui/top.tsx";

const RULES: [string, string][] = [
  ["نحن زملاء. اختلف مع الرأي لا مع صاحبه.", "We are colleagues. Challenge ideas, not people."],
  [
    "لا تنشر ما يخص غيرك دون إذنه: صورته أو رقمه أو حديثًا بينكما.",
    "Respect privacy. Don't share anyone's photo, number or messages without permission.",
  ],
  [
    "السؤال دون اسم لمن يتحرج من السؤال، لا لمن يقصد الإساءة.",
    "Anonymous questions are for people who feel shy to ask, never for hurting others.",
  ],
  [
    "لا بيع للإجابات، ولا حلول جاهزة للواجبات، ولا أسئلة امتحانات.",
    "Academic integrity comes first: no selling answers, no ready-made homework, no exam questions.",
  ],
  [
    "رأيت مخالفة؟ أبلغ عنها. يدوّن المشرف سبب قراره، ولا يستطيع محوه.",
    "See something wrong? Report it. Every moderator decision is recorded with its reason and can't be erased.",
  ],
];

export function About() {
  return (
    <>
      <Top title={say("عن صوتنا", "About Sutna")} />
      <section className="block stack about">
        <Mark size={40} />
        <h2>
          {say(
            "مكان لحياة الجامعة كلها، فيما عدا الدرجات والحضور",
            "A place for all of university life except grades and attendance",
          )}
        </h2>
        <p>
          {say(
            'صوتنا من "SU Tech" ومن الصوت: اللي عندك تقوله، واللي دفعتك عايشاه. مفيش إعلانات، ومفيش خوارزمية بتقرر تشوف إيه: كل حاجة بالترتيب اللي اتكتبت بيه، وليها آخر.',
            'Sutna is Arabic for "our voice", and begins like SU Tech. There are no ads, and no algorithm decides what you see: everything comes in the order it was written, and it has an end.',
          )}
        </p>
      </section>
      <section className="block stack">
        <h2>{say("ميثاقنا", "Community guidelines")}</h2>
        <ol className="rules">
          {RULES.map(([ar, en]) => (
            <li key={en}>{say(ar, en)}</li>
          ))}
        </ol>
      </section>
      <section className="block stack">
        <img
          src="brand/university.svg"
          alt={say("جامعة السويدي للتكنولوجيا", "SU Tech, ElSewedy University")}
          width="180"
          height="70"
          className="for-light"
        />
        <img src="brand/university-white.svg" alt="" width="180" height="70" className="for-dark" />
        <p>
          {say(
            "أنشأه مصطفى الشريف، طالب الذكاء الاصطناعي وعلوم البيانات، لجامعته. ليس خدمة رسمية من الجامعة بعد، والشفرة المصدرية مفتوحة لمن يريد مراجعتها أو البناء عليها.",
            "Built by Mustafa ElSherif, an AI and data science student, for his university. It is not an official university service yet, and the source code is open for review.",
          )}
        </p>
        <a className="at ltr" href="https://github.com/Mustafa-elsherif/sutna" target="_blank" rel="noopener noreferrer">
          github.com/Mustafa-elsherif/sutna
        </a>
        <p className="dim small">
          {say(
            "الخط: Rubik. الأيقونات: Phosphor. الصور وأصحابها في ",
            "Typeface: Rubik. Icons: Phosphor. The photographs and who took them are in ",
          )}
          <a
            className="at"
            href="https://github.com/Mustafa-elsherif/sutna/blob/main/CREDITS.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            CREDITS
          </a>
          .
        </p>
      </section>
    </>
  );
}
