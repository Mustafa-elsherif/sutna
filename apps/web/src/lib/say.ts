/** Two languages, side by side where they are used. `say("المجموعات", "Groups")` gives the one in use.
 * Changing the language draws the whole page again, so nothing else has to listen. */

export type Language = "ar" | "en";

const KEY = "sutna.language";
let language: Language = "ar";

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // A browser that keeps nothing still works, and asks again next time.
  }
};
export const memory = { read, write };

export const languageNow = (): Language => language;

export function speak(to: Language): void {
  language = to;
  write(KEY, to);
  document.documentElement.lang = to;
  document.documentElement.dir = to === "ar" ? "rtl" : "ltr";
}

/** What the link asks for with ?lang=en, then what was chosen before, then what the browser speaks, then Arabic. */
export function findLanguage(): Language {
  const asked = new URLSearchParams(location.search).get("lang");
  if (asked === "ar" || asked === "en") return asked;
  const kept = read(KEY);
  if (kept === "ar" || kept === "en") return kept;
  return navigator.languages.some((l) => l.startsWith("ar")) || !navigator.languages.some((l) => l.startsWith("en"))
    ? "ar"
    : "en";
}

export const say = (ar: string, en: string): string => (language === "ar" ? ar : en);

/** A few short things in one line, with the comma of the language. */
export const listed = (...of: (string | false | null | undefined | 0)[]): string =>
  of.filter(Boolean).join(language === "ar" ? "، " : ", ");

const plain = { ar: new Intl.NumberFormat("ar-EG-u-nu-latn"), en: new Intl.NumberFormat("en-EG") };
const short = {
  ar: new Intl.NumberFormat("ar-EG-u-nu-latn", { notation: "compact", maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat("en-EG", { notation: "compact", maximumFractionDigits: 1 }),
};
export const number = (n: number): string => (n < 10_000 ? plain : short)[language].format(n);

/** Arabic counts one, two, three to ten, and more in four ways: ["تعليق", "تعليقان", "تعليقات", "تعليق"]. */
export type Counted = readonly [
  ar: readonly [one: string, two: string, few: string, many: string],
  en: readonly [one: string, many: string],
];

export function many(n: number, [ar, en]: Counted): string {
  if (language === "en") return `${number(n)} ${n === 1 ? en[0] : en[1]}`;
  if (n === 1) return ar[0];
  if (n === 2) return ar[1];
  const last = n % 100;
  return `${number(n)} ${last >= 3 && last <= 10 ? ar[2] : ar[3]}`;
}

export const REMARKS: Counted = [
  ["تعليق", "تعليقان", "تعليقات", "تعليق"],
  ["comment", "comments"],
];
export const PEOPLE: Counted = [
  ["شخص", "شخصان", "أشخاص", "شخص"],
  ["person", "people"],
];
export const MEMBERS: Counted = [
  ["عضو", "عضوان", "أعضاء", "عضو"],
  ["member", "members"],
];
export const VOTES: Counted = [
  ["صوت", "صوتان", "أصوات", "صوت"],
  ["vote", "votes"],
];
export const DAYS: Counted = [
  ["يوم", "يومان", "أيام", "يوم"],
  ["day", "days"],
];
export const PICTURES: Counted = [
  ["صورة", "صورتان", "صور", "صورة"],
  ["photo", "photos"],
];
export const FOLLOWERS: Counted = [
  ["متابع", "متابعون", "متابعون", "متابع"],
  ["follower", "followers"],
];
export const POSTS: Counted = [
  ["منشور", "منشوران", "منشورات", "منشور"],
  ["post", "posts"],
];
export const CHEERED: Counted = [
  ["تفاعل واحد", "تفاعلان", "تفاعلات", "تفاعلًا"],
  ["reaction", "reactions"],
];
