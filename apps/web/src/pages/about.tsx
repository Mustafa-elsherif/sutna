import { say } from "../lib/say.ts";
import { Mark } from "../ui/mark.tsx";
import { Top } from "../ui/top.tsx";

const RULES: [string, string][] = [
  ["إحنا زمايل. اختلف مع الكلام، مش مع صاحبه.", "We are colleagues. Disagree with what is said, not with who says it."],
  [
    "متنشرش حاجة خاصة بحد من غير ما تسأله: صورته، رقمه، أو كلام بينكم.",
    "Do not post what belongs to someone else without asking: their picture, their number, or what they told you.",
  ],
  [
    "السؤال من غير اسم للي محرج يسأل، مش للي عايز يجرح.",
    "Asking without a name is for those too shy to ask, not for those who mean to hurt.",
  ],
  [
    "مفيش بيع إجابات، ولا حلول واجبات جاهزة، ولا أسئلة امتحانات.",
    "No selling answers, no ready-made homework, no exam questions.",
  ],
  [
    "شفت حاجة غلط؟ بلّغ. المشرف بيكتب سبب قراره، ومبيقدرش يمسحه.",
    "Something wrong? Report it. The moderator writes down why they decided, and cannot erase it.",
  ],
];

export function About() {
  return (
    <>
      <Top title={say("عن صوتنا", "About Sutna")} />
      <section className="block stack about">
        <Mark size={64} />
        <h2>
          {say("مكان لحياة الجامعة كلها، غير الدرجات والحضور", "A place for all of university life but grades and attendance")}
        </h2>
        <p>
          {say(
            'صوتنا من "SU Tech" ومن الصوت: اللي عندك تقوله، واللي دفعتك عايشاه. مفيش إعلانات، ومفيش خوارزمية بتقرر تشوف إيه: كل حاجة بالترتيب اللي اتكتبت بيه، وليها آخر.',
            'Sutna is Arabic for "our voice", and begins like SU Tech. There are no ads, and no algorithm decides what you see: everything comes in the order it was written, and it has an end.',
          )}
        </p>
      </section>
      <section className="block stack">
        <h2>{say("اتفاقنا", "What we agree on")}</h2>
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
            "عمله مصطفى الشريف، طالب ذكاء اصطناعي وعلوم بيانات، لجامعته. لسه مش خدمة رسمية من الجامعة، والكود مفتوح لأي حد يراجعه أو يكمل عليه.",
            "Made by Mustafa ElSherif, a student of AI and data science, for his university. It is not an official service of the university yet, and the code is open for anyone to check or carry on.",
          )}
        </p>
        <a className="at ltr" href="https://github.com/Mustafa-elsherif/sutna" target="_blank" rel="noopener noreferrer">
          github.com/Mustafa-elsherif/sutna
        </a>
        <p className="dim small">
          {say(
            "الخط: زين. الأيقونات: Phosphor. الصور وأصحابها في ",
            "Typeface: Zain. Icons: Phosphor. The photographs and who took them are in ",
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
