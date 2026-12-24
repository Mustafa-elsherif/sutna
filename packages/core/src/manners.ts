/** What may be written here.
 *
 * Sutna carries the name of a university, and everyone in it is known by their real name. The rules
 * below are the ones a department would put on a notice board: no insults, nothing sexual, no slurs
 * at anyone's religion, country or looks, and nobody's phone number or national number in public.
 *
 * Three things keep this honest:
 *
 * - It reads the words as a person would. Elongation (كسسسس), diacritics, Latin letters standing in
 *   for Arabic ones (7, 3, 5) and dots between letters (f.u.c.k) are all read back to the plain word
 *   before anything is matched.
 * - It matches whole words, never pieces of them, so a word that merely contains another word
 *   passes. "Scunthorpe" and "حسن" are not insults.
 * - It never changes what somebody wrote and never hides it quietly. Writing is either accepted as
 *   it stands, or refused with the reason, before it is saved.
 *
 * The lists are short and literal on purpose. They stop the words that are thrown in anger; they are
 * not a filter for meaning, and they are not a judge of ideas. Everything they miss is for a person
 * to report and for a moderator to decide, which is why `reports` and the moderators' book exist.
 */

/** Why a piece of writing was refused. The page has a sentence for each. */
export type Breach = "insult" | "sexual" | "slur" | "contact" | "emoji" | "shouting";

export interface Verdict {
  ok: boolean;
  breach?: Breach;
  /** The word or number that was found, for the writer to see. Never stored. */
  found?: string;
}

const FINE: Verdict = { ok: true };

/* ---------------------------------------------------------------- reading the words as they sound */

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" }; // prettier-ignore
/** Letters people type as digits when they write Arabic in Latin script, and the reverse. */
const AS_ARABIC: Record<string, string> = { "2": "ء", "3": "ع", "4": "غ", "5": "خ", "6": "ط", "7": "ح", "8": "غ", "9": "ق" }; // prettier-ignore
const AS_LATIN: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", $: "s" }; // prettier-ignore
const SAME_LETTER: Record<string, string> = { أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ى: "ي", ئ: "ي", ة: "ه", ؤ: "و", ک: "ك", ی: "ي" }; // prettier-ignore

const swap = (text: string, table: Record<string, string>) => text.replace(/./gu, (ch) => table[ch] ?? ch);

/** The same, but only where the mark stands between or beside letters, so "150 EGP" keeps its digits. */
const swapInWords = (text: string, table: Record<string, string>) =>
  text.replace(/(?<=\p{L})[^\p{L}\s]|[^\p{L}\s](?=\p{L})/gu, (ch) => table[ch] ?? ch);

/** Three letters in a row become one: "كسسسس" and "fuuuck" read as the plain word. */
const unstretch = (text: string) => text.replace(/(.)\1{1,}/gu, "$1");

/** Dots, dashes and stars between single letters are dropped: "f.u.c.k" reads as one word. */
const unspace = (text: string) => text.replace(/(?<=\p{L})[.\-_*'`·,]+(?=\p{L})/gu, "");

/** The Arabic of a sentence, as plain letters with single spaces. */
function arabicOf(text: string): string {
  const digits = swap(unspace(text).replace(DIACRITICS, ""), ARABIC_DIGITS);
  const letters = unmask(unspread(swapInWords(digits, AS_ARABIC)));
  return unstretch(swap(letters, SAME_LETTER).replace(/[^\u0621-\u064A]+/g, " ")).trim();
}

/** Marks used to mask a word from the middle — n*des, f.u.c.k, حـ_مار — taken out where they stand
 * between two letters, so the word underneath is read. Numbers and addresses are untouched: the
 * marks must have a letter on both sides, and contact details are looked for in the raw text. */
const unmask = (text: string) => text.replace(/(?<=\p{L})[*._\-+'"|~^]+(?=\p{L})/gu, "");

/** Single letters set apart — "s t u p i d" — joined back into the word they spell. Four or more in
 * a row, so initials and a lone "a" or "I" in a sentence are left alone. */
const unspread = (text: string) =>
  text.replace(/(?:(?:^|\s)\p{L}(?=\s)){3,}(?:\s\p{L})(?=\s|$)/gu, (run) => ` ${run.replace(/\s+/gu, "")} `);

/** The Latin of a sentence, as plain lower-case letters with single spaces. */
function latinOf(text: string): string {
  const letters = unmask(unspread(swapInWords(unspace(text).toLowerCase(), AS_LATIN)));
  return unstretch(letters.replace(/[^a-z]+/g, " ")).trim();
}

/* ------------------------------------------------------------------------------- what is refused */

/** Arabic insults and curses, in the forms they are typed in Egypt. Matched as whole words. */
const AR_INSULT = `
  كس كسم كسمك كسمه كسمها كسمين طيز طيزك خول خولات خرا خرة خره شرموط شرموطه شرموطة شراميط
  منيك منيوك متناك متناكه متناكة لبوه لبوة زبي زبك زب علق متعلق قحبه قحبة عرص عرصه عرصة
  وسخه وسخة حقير حقيره حقيرة واطي واطيه واطية بهيمه بهيمة حمار حماره حمارة حمير حمره
  غبي غبيه غبية اغبيا اغبياء حقرا حقراء وسخين واطيين تافهين جهله جهلاء
  تافه تافهه تافهة احمق حمقاء معتوه مجنون مختل بليد جحش تيس خنزير كلب كلبه كلبة قذر قذره قذرة
  انجب اخرس اطبق الطم موت انقلع العن ملعون منحط نذل سافل سافله سافلة وقح وقحه وقحة
`;
/** Arabic words about sex or the body, which have no place on a university page. */
const AR_SEXUAL = `
  نيك ينيك تنيك ناك نياكه نياكة جنس جنسي جنسيه جنسية سكس بورن اباحي اباحيه اباحية عاهره عاهرة
  داعر داعره داعرة زنا شهوه شهوة مؤخره مؤخرة صدر عاري عاريه عارية تعري
`;
/** Arabic words thrown at a person for their religion, country, colour or body. */
const AR_SLUR = `
  كافر كافره كافرة كفره كفرة ملحد ملحده ملحدة مرتد زنديق يهودي صهيوني نصراني صليبي رافضي
  عبد عبيد زنجي زنوج اسود بربري متخلف متخلفه متخلفة معاق معوق اعمى اعور اطرش اهبل هبله هبلة
  منغولي داون قزم سمين سمينه سمينة تخين تخينه تخينة
`;
/** English, the same three lists together with the spellings people reach for. */
const EN_INSULT = `
  fuck fucks fucked fucker fuckers fucking motherfucker shit shitty bullshit crap damn
  bastard bitch bitches asshole arsehole ass arse dick dickhead prick cunt twat wanker
  idiot idiots idiotic stupid dumb moron morons moronic imbecile loser losers
  jerk scum scumbag trash garbage pig dog filthy disgusting pathetic worthless useless
  shutup stfu wtf fck fuk fuq phuck
`;
/** The same Egyptian words, typed in Latin letters and numbers — the way they are written in chat.
 * They are read as Latin, because nothing in them is an Arabic letter. */
const AR_IN_LATIN = `
  7omar 7omaar homar hemar 7emar khawal khawalat kosom kosomak kosomek kosommak
  sharmoot sharmoota sharmota sharameet zeft zebala ahbal habla atheet metnak
  ebn wes5 wes5a weskha ars 3ars 3arsa 3ars2 bahayem bahaym 7ayawan hayawan
  gahash gahsh 3abeet 3abet ghabi ghaby ghabia tafeh tafha
`;
const EN_SEXUAL = `
  sex sexy sexual porn porno pornography nude nudes naked horny orgasm masturbate
  whore slut hooker prostitute boobs tits penis vagina erotic nsfw onlyfans
`;
const EN_SLUR = `
  nigger nigga niggers faggot fag fags dyke tranny kike spic chink gook wetback raghead
  terrorist infidel kafir heretic apostate crippled cripple midget fatso fatty retard retarded
`;

const SETS: readonly (readonly [Breach, Set<string>])[] = [
  ["insult", words(AR_INSULT, EN_INSULT, AR_IN_LATIN)],
  ["sexual", words(AR_SEXUAL, EN_SEXUAL)],
  ["slur", words(AR_SLUR, EN_SLUR)],
];

function words(...lists: string[]): Set<string> {
  const all = lists
    .join(" ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/[a-z]/i.test(w) ? latinOf(w) : arabicOf(w)));
  return new Set(all);
}

/** What clings to the front of an Arabic word without changing it: و، ف، ب، ك، ل، ال and their pairs. */
const CLINGS = ["", "و", "ف", "ب", "ك", "ل", "ال", "وال", "فال", "بال", "كال", "لل", "ولل", "يا", "ياد"];

/** Every way one written word could stand for a listed one. */
function* forms(word: string): Generator<string> {
  yield word;
  if (/^[\u0621-\u064A]/.test(word)) {
    for (const cling of CLINGS) {
      if (cling && word.startsWith(cling) && word.length > cling.length + 1) yield word.slice(cling.length);
    }
    // Trailing ي/ك/ه/ها/هم are "my", "your", "his", "her", "their" and leave the word itself.
    for (const tail of ["ي", "ك", "ه", "ها", "هم", "كم", "كي", "نا"]) {
      if (word.endsWith(tail) && word.length > tail.length + 2) yield word.slice(0, -tail.length);
    }
  }
}

/** A Latin word without its vowels. "nudes" and "n*des" share "nds", so a masked vowel is still
 * read. Only words that carry a mask are looked up this way, so "ads" stays "ads". */
const bones = (word: string) => word.replace(/[aeiouy]/g, "");
let SKELETONS: (readonly [Breach, Set<string>])[] | null = null;
function skeletons(): (readonly [Breach, Set<string>])[] {
  SKELETONS ??= SETS.map(([breach, list]) => {
    const set = new Set<string>();
    for (const word of list) if (/^[a-z]{4,}$/.test(word)) set.add(bones(word));
    return [breach, set] as const;
  });
  return SKELETONS;
}

/** Words written with a mark standing in for a letter: n*des, f#ck, حـ*مار. */
function masked(text: string): Verdict {
  for (const written of text.toLowerCase().split(/\s+/)) {
    if (!/^[a-z]*[*#%&?!+][a-z*#%&?!+]*[a-z]$/.test(written) || written.length < 4) continue;
    const skeleton = bones(written.replace(/[^a-z]/g, ""));
    if (skeleton.length < 3) continue;
    for (const [breach, set] of skeletons()) if (set.has(skeleton)) return { ok: false, breach, found: written };
  }
  return FINE;
}

function sweep(sentence: string): Verdict {
  if (!sentence) return FINE;
  for (const written of sentence.split(" ")) {
    if (written.length < 2) continue;
    for (const form of forms(written)) {
      for (const [breach, list] of SETS) if (list.has(form)) return { ok: false, breach, found: written };
    }
  }
  return FINE;
}

/* ------------------------------------------------------------- numbers that belong to one person */

/** An Egyptian mobile number, a national number, or an email address, written in public. */
const CONTACT: readonly [RegExp, string][] = [
  [/(?<!\d)(?:\+?20|0)1[0125]\d{8}(?!\d)/, "phone"],
  [/(?<!\d)[23]\d{13}(?!\d)/, "national number"],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/, "email"],
];

/* ------------------------------------------------------------------------------------- the faces */

/** Emoji that stand for what the lists above refuse in words. */
const RUDE_EMOJI = /[\u{1F595}\u{1F346}\u{1F4A6}\u{1F351}\u{1F4A9}\u{1F608}\u{1F47F}]|🖕|🍆|💦|🍑|💩|😈|👿/u;
const EMOJI = /\p{Extended_Pictographic}/gu;
/** Enough to say how you feel; past this a post is noise. */
const MANY_EMOJI = 12;
/** Shouting: a long run of capitals, or a wall of marks. */
const SHOUT = /[A-Z]{15,}|[!?؟]{6,}/;
/** Capitals with the spaces taken out, so a shouted sentence is seen as one. */
const shouting = (text: string) => SHOUT.test(text) || SHOUT.test(text.replace(/[^\p{L}!?؟]+/gu, ""));

/* --------------------------------------------------------------------------------- the one check */

export interface Manners {
  /** Longer writing (a post, a letter) may carry more faces than a name or a one-line headline. */
  long?: boolean;
  /** Whether a phone number or an email may be written: true in a private message, false in public. */
  contact?: boolean;
}

/** Read a piece of writing the way a person would, and say whether it may be kept. */
export function look(written: string, how: Manners = {}): Verdict {
  const text = written.trim();
  if (!text) return FINE;

  const faces = text.match(EMOJI)?.length ?? 0;
  if (RUDE_EMOJI.test(text)) return { ok: false, breach: "emoji", found: (RUDE_EMOJI.exec(text) ?? [""])[0] };
  if (faces > (how.long ? MANY_EMOJI : 4)) return { ok: false, breach: "emoji", found: String(faces) };
  if (shouting(text)) return { ok: false, breach: "shouting" };

  if (!how.contact) {
    const plain = swap(text, ARABIC_DIGITS);
    for (const [pattern, kind] of CONTACT) {
      const hit = pattern.exec(plain);
      if (hit) return { ok: false, breach: "contact", found: kind };
    }
  }

  const arabic = sweep(arabicOf(text));
  if (!arabic.ok) return arabic;
  const latin = sweep(latinOf(text));
  if (!latin.ok) return latin;
  return masked(text);
}

/** True when the writing may be kept as it stands. */
export const polite = (written: string, how?: Manners): boolean => look(written, how).ok;
