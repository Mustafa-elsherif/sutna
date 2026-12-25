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
    "لكل منشور صاحب معروف. لا حسابات مجهولة ولا نشر دون اسم.",
    "Every post has a name on it. There are no anonymous accounts and no anonymous posts.",
  ],
  [
    "الشتائم والتهديد والمحتوى غير اللائق لا تُرسل من الأصل: يتوقف زر الإرسال حتى تعدّل النص.",
    "Insults, threats and indecent content can't be sent at all: the send button stays shut until the text is changed.",
  ],
  [
    "احترم صمت الآخرين. من لا تعرفه تصله منك رسالة واحدة حتى يقبل.",
    "Respect people's space. Someone you don't know gets one message from you until they accept.",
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
        <h2>{say("شبكة اجتماعية لجامعة واحدة", "A social network for one university")}</h2>
        <p>
          {say(
            "الاسم من SU Tech ومن الصوت: صوت كل من في الجامعة. صور وقصص ومجموعات ومحادثات بين أشخاص يعرف بعضهم بعضًا بأسمائهم الحقيقية. لا إعلانات، ومنشورات من تتابعهم تصلك بترتيب نشرها، ولها آخر.",
            "Sutna is Arabic for “our voice”, and begins like SU Tech. Photos, stories, groups and conversations between people who know each other by their real names. There are no ads. Posts from people you follow come in the order they were shared, and there is an end to them.",
          )}
        </p>
        <p className="dim small">
          {say(
            "«استكشف» وحدها مرتبة: تتقدم الصور الأحدث والأكثر تفاعلًا، بالترتيب نفسه لكل من يفتحها. لا يؤثر فيها ما تشاهده أو تبحث عنه.",
            "Only Explore is ranked: newer photos with more reactions come first, in the same order for everyone. What you view or search for has no effect on it.",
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
