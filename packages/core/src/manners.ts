/** What may not be sent here.
 *
 * The same file runs twice: in the page while a person is still typing, so that the button to send
 * stays shut and nothing leaves the device, and on the server, where it cannot be stepped around.
 *
 * It reads as a person would. Stretched letters (غبيييي), diacritics, digits and marks that stand in
 * for letters (7omar, sh1t, f*ck), letters set apart (s t u p i d) and look-alike letters from other
 * alphabets are read back to the plain word before anything is compared.
 *
 * And it is careful about what it refuses. A word that is obscene wherever it stands is refused
 * everywhere. A word that is an insult only when it is thrown at somebody (كلب, "stupid") is refused
 * when it is thrown at somebody: a lost dog, a stupid bug and "عبد الله" all pass. The sentences that
 * hold it to both are in test/manners.test.ts.
 *
 * Nothing is rewritten and nothing is quietly hidden. What no list can know is for people to report
 * and for a moderator to judge.
 */

/** Why something may not be sent. The page has a sentence for each. */
export type Breach = "insult" | "sexual" | "slur" | "threat" | "contact" | "emoji" | "shouting";

export interface Verdict {
  ok: boolean;
  breach?: Breach;
  /** What was found, for the writer to see. It is never stored. */
  found?: string;
}

export interface Manners {
  /** Longer writing may carry more emoji than a name or a headline. */
  long?: boolean;
  /** Whether a phone number or an address may be written: in a private message, yes. */
  contact?: boolean;
}

const FINE: Verdict = { ok: true };

/* -------------------------------------------------------------------------------- the plain word */

const UNSEEN = /[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu;
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]|[\u0300-\u036F]/g;
const pairs = (from: string, to: string): Record<string, string> =>
  Object.fromEntries([...from].map((ch, i) => [ch, [...to][i] as string]));
const swap = (text: string, table: Record<string, string>) => text.replace(/./gsu, (ch) => table[ch] ?? ch);

/** Letters of other alphabets that look the same as Latin ones. */
const LOOKALIKES = pairs("аеосіхрукмтвнѕјԁɡαοερτυικνßı", "aeocixpykmtbhsjdgaoeptuikvbi");
const DIGITS = pairs("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789");
const SAME_LETTER = pairs("أإآٱىئةؤکیڤپچگ", "ااااييهوكيفبجك");
/** Digits and marks typed for letters, in English and in Arabic. */
const AS_LATIN = pairs("013457@$!|", "oieastasii");
const AS_ARABIC = pairs("2356789", "ءعخطحغق");

/** A run of one letter, in every way it may have been meant: "fuuuck" is fuck, "asss" is ass. */
function* unstretched(word: string): Generator<string> {
  yield word;
  const twice = word.replace(/(.)\1{2,}/gu, "$1$1");
  if (twice !== word) yield twice;
  const once = word.replace(/(.)\1+/gu, "$1");
  if (once !== word && once !== twice) yield once;
}

/** Letters set apart and marks between them: "s t u p i d", "i d 1 0 t", "f.u.c.k", "ك_س_م_ك". */
const joined = (text: string) =>
  text
    .replace(/(?<=^|\s)\p{L}(?:[\s.\-_*'`·,،+~|/\\]+[\p{L}\d]){2,}(?=$|[\s.!?؟,،])/gu, (run) => run.replace(/[^\p{L}\d]+/gu, ""))
    .replace(/(?<=\p{L})[.\-_*'`·+~|]+(?=\p{L})/gu, (mark, at: number, all: string) => {
      // "end.Then" and "well-known" are two words. "st.u.p" is one: a single letter stands alone.
      const before = /(?:^|[^\p{L}])\p{L}{1,2}$/u.test(all.slice(0, at));
      const after = /^\p{L}{1,2}(?:[^\p{L}]|$)/u.test(all.slice(at + mark.length));
      return before || after || mark.includes("*") || mark.includes("_") ? "" : " ";
    });

interface Word {
  /** Every plain form it may stand for. */
  forms: string[];
  /** As it was typed. */
  typed: string;
}

const LATIN = /[a-z]/;
const ARABIC = /[\u0621-\u064A]/;

function wordsOf(text: string): Word[] {
  const found: Word[] = [];
  for (const typed of joined(text).split(/[\s,،;؛:"“”«»()[\]{}<>…]+/u)) {
    const bare = typed.replace(/^[.!?؟'’\-_]+|[.?؟'’\-_]+$/gu, "");
    if (!bare) continue;
    const forms = new Set<string>();
    if (ARABIC.test(bare)) {
      const letters = swap(swap(bare, AS_ARABIC), SAME_LETTER).replace(/[^\u0621-\u064A]/g, "");
      for (const form of unstretched(letters)) for (const one of bared(form)) forms.add(one);
    }
    const low = bare.toLowerCase();
    if (LATIN.test(low)) {
      // Arabic written in Latin letters keeps its digits: 7omar, 5awal.
      for (const form of unstretched(low.replace(/[^a-z0-9]/g, ""))) forms.add(form);
      // A55 is a room, not a word.
      if (!/^[a-z]\d+[a-z]?$/.test(low)) {
        for (const form of unstretched(swap(low, AS_LATIN).replace(/[^a-z]/g, ""))) forms.add(form);
      }
    }
    if (forms.size > 0) found.push({ forms: [...forms], typed });
  }
  return found;
}

/** What clings to the front of an Arabic word, and to its end, without changing what it is. */
const FRONT = ["ولل", "وال", "فال", "بال", "كال", "يا", "ال", "لل", "و", "ف", "ب", "ل"];
const END = ["كم", "كو", "هم", "ها", "نا", "ين", "ات", "ي", "ك", "ه"];
/** Names and words that only look like a listed one with something clinging to it. */
const INNOCENT = new Set("خوله بكس لكس فكس وكس كسه".split(" "));

function bared(word: string): string[] {
  if (INNOCENT.has(word)) return [];
  const all = [word];
  for (const front of FRONT) if (word.startsWith(front) && word.length - front.length >= 3) all.push(word.slice(front.length));
  const bare = all.slice();
  for (const form of bare)
    for (const end of END) if (form.endsWith(end) && form.length - end.length >= 3) all.push(form.slice(0, -end.length));
  return all.filter((form) => !INNOCENT.has(form));
}

/* ------------------------------------------------------------------------------ what is refused */

const list = (words: string) => new Set(words.split(/\s+/).filter(Boolean));

/** Refused wherever they stand. */
const ALWAYS: readonly (readonly [Breach, Set<string>])[] = [
  [
    "insult",
    list(`
      كس كسم كسمك كسمه كسمها كسمكو كسمين كسك كسختك كسامك كسمامك طيز طياز خول خولات خرا خره خرائي
      شرموط شرموطه شراميط شرمطه متشرمط منيوك منيوكه متناك متناكه متناكين اتناك قحبه قحاب عرص عرصه عرصات معرص معرصين تعريص
      زبي زبك زبه زبر زبري زبوره بضان بيضان بضاني نيك انيك ينيك تنيك ناك نيكه نيكني نيكك هنيكك متنيك نياكه احا
      مومس عاهره عاهرات ديوث قواد قوادين سافل سافله سفله حقير حقيره حقرا نذل انذال منحط منحطه منحطين وقح وقحه
      يلعن ملعون ملعونه ينعل
      fuck fucks fucked fucker fuckers fucking fuckin fuk fuking fck fcking fvck phuck motherfucker motherfucking mf fuckyou fuckoff
      shit shits shitty bullshit bitch bitches bitchy asshole assholes arsehole jackass dumbass dickhead dickheads
      bastard bastards cunt cunts twat twats wanker wankers prick pricks douche douchebag scumbag scumbags stfu
      idiot idiots moron morons moronic imbecile imbeciles
      kos kosom kosomak kosomk kosomek kosommak ksomak ksmk kosmk ksm kosomo koskhtk
      5awal 5wal khawal khwal 5awalat khawalat sharmot sharmota sharmoot sharmoota sharmouta sharameet shrmota
      a7a a7eh metnak mtnak metnaka mitnak manyouk manyok 3ars 3rs m3ars me3aras zeby zebby zebak zebbak teezak tezak
      khara 5ara beydan bedan ahbal 7a2eer 7aqeer haqir safel gazma
    `),
  ],
  [
    "sexual",
    list(`
      سكس سكسي سكسيه بورن بورنو اباحي اباحيه اباحيات
      sexy sexting porn porno pornography pornhub xnxx xvideos nudes horny blowjob handjob dildo
      boobs tits titties pussy penis whore whores slut sluts slutty hooker masturbate masturbating onlyfans milf
      sks neek anik
    `),
  ],
  [
    "slur",
    list(`
      زنوج زنجي زنجيه مخنث مخنثين خنيث منغولي منغوليه
      nigger niggers nigga niggas faggot faggots fag fags tranny kike kikes gook wetback raghead towelhead
      retard retards retarded mongoloid sandnigger
    `),
  ],
];

/** Ordinary words, until somebody is called one. */
const THROWN: readonly (readonly [Breach, Set<string>])[] = [
  [
    "insult",
    list(`
      غبي غبيه اغبيا حمار حماره حمير بهيم بهيمه بهايم كلب كلبه كلاب حيوان حيوانه حيوانات خنزير خنزيره خنازير جحش قرد قرده بقره جاموسه معزه
      تافه تافهه تافهين عبيط عبيطه عبط اهبل هبله هبل احمق حمقا متخلف متخلفه متخلفين بليد بليده جاهل جاهله معتوه مختل
      وسخ وسخه وسخين قذر قذره زباله جزمه صرصار مقرف مقرفه معفن معفنه فاشل فاشله فاشلين واطي واطيه علق لبوه عره كذاب كذابه حرامي حراميه
      رخيص رخيصه جبان جبانه نصاب نصابه وضيع وضيعه حثاله شمام بجح بجحه
      stupid dumb fool clown loser losers pathetic worthless useless trash garbage pig pigs dog dogs donkey cow rat snake jerk
      disgusting filthy scum freak psycho ugly liar coward ass arse dick hoe brainless crap
      7omar 7mar homar hemar 7ayawan haywan hayawan kalb klb kalba 3bee6 3abee6 3abit 8aby ghabi ghaby gaby ghabia ghabya ghabeya ghabiya 8abya 3abeet 3beet zebala tafeh tafha ga7sh gahsh
      5anzeer khanzeer wes5 wes5a ma3tooh habla fashel
    `),
  ],
  [
    "slur",
    list(`
      كافر كافره كفره ملحد ملحده زنديق مرتد يهودي نصراني رافضي صليبي شاذ شاذه شواذ معاق معاقه معوق اعمي اعور اطرش قزم قزمه
      تخين تخينه سمين سمينه اسود سودا داون
      fat fatso fatty midget cripple crippled infidel kafir terrorist terrorists apostate dyke chink spic gay homo blackie
    `),
  ],
  ["sexual", list("عاريه جامده مزه مزتي ركبه")],
];

/** Who it is thrown at: one of the five words before it. */
const AT = list(`
  يا ي يابن يبن انت انتي انته انتا انتو انتم انتوا هو هي هما هم انتما ده دي دا دول واحد واحده ناس شكلك شكله شكلها كلك كلكم كلكو اسمك طول
  الدكتور دكتور الدكتوره المعيد المعيده البنت البت الواد الولد الراجل الست الطالب صاحبك ابوك امك اخوك اختك اهلك
  you u ur youre yourself yall he hes she shes they theyre him her them guy girl dude bro prof professor teacher
  shaklak shaklk shaklek enty look looks looking sound act
  ya yaba enta inta enty enti entu ento howa heya da di dah ebn ibn bent
`);
/** "انا غبي" is a person speaking of themselves, and "ليس غبيًا" is a kindness. */
const SPARED = list(`
  انا اني احنا نحن كنت مش مو ليس ليست لست ليسوا لا غير بدون عندي عندك عنده عندها سؤال سؤالي السؤال فكره رقم لون
  i im ive me my we were not never isnt arent aint dont doesnt question questions have has got
`);
/** After these the word is a thing somebody has or is near, not what they are. */
const HAS = list(
  "have has had got love loves with own owns want wants see saw feed walk lost found and or عندك عنده عندها معاك معاه بتحب بيحب شفت شاف فقد وجد لقي ضاع ضاعت",
);

/** Several words that together say what none of them does alone. Compared with the plain text. */
const TOGETHER: readonly (readonly [Breach, RegExp])[] = [
  ["threat", /(?:^| )(?:ه|ح|راح |سوف |س|لا)(?:ا)?(?:قتل|موت|دبح|ضرب|كسر|عور|ولع ف|دفن|فضح|شنق|حرق)(?:ك|كي|كم|كو|يك|يكي)(?= |$)/],
  ["threat", /(?:^| )(?:ه|ح|راح |س|و)(?:ا)?(?:كسر|هشم|فتح) (?:وشك|راسك|دماغك|عضمك|سنانك|ايدك|رجلك)/],
  [
    "threat",
    /(?:^| )(?:ه|ح|س)(?:ا)?(?:نشر|نزل|وزع|بعت|فضح) (?:كل )?(?:صورك|صورتك|محادثاتك|الشات بتاعك|فضايحك)(?= |$)(?! (?:من|اللي من|بتاعت|النهارده|بكره|لما|في الالبوم|اول ما))/,
  ],
  [
    "threat",
    /(?:^| )(?:اقتل|موت|اقتلي|موتي|انتحر|انتحري|اشنق|ادبح)(?: نفسك)(?= |$)|(?:^| )(?:روح|روحي|يلا) (?:موت|موتي|انتحر|انتحري)(?= |$)|(?:^| )(?:ياريتك|يا ريتك|ليتك) (?:تموت|تموتي|مت)(?= |$)|(?:^| )(?:موت|موتي) (?:بقي|يا)(?= |$)/,
  ],
  ["threat", /(?:^| )(?:عارف|عارفه|عارفين|هعرف|انا عارف) (?:بيتك|بيتكم|عنوانك|ساكن فين|ساكنه فين)(?: وهجيلك| وهاجيلك| وهتشوف)/],
  [
    "threat",
    /\b(?:i ?will|ill|i ?am ?(?:gonna|going to)|im ?(?:gonna|going to)|gonna|imma|we ?will) (?:(?:find|catch|get) (?:you|u) and )?(?:kill|murder|hurt|beat|stab|shoot|destroy|rape|expose|ruin|slap|punch) (?:you|u|ur|your)\b(?! (?:at|in|to(?! (?:every|all|people|the whole|your (?:parents|family|father|mother|friends)))|a|an|the|some|there|with)\b)/,
  ],
  [
    "threat",
    /\b(?:kill (?:yourself|yourselves|urself|ur self)|kys|go (?:and )?die|hope (?:you|u) die|you should die|deserves? to die|end your life|hang yourself|drink bleach)\b/,
  ],
  [
    "threat",
    /\b(?:i know where (?:you|u) live(?! in (?:the|this|your) game)|watch your back(?! (?:pack|posture|pain|muscles))|(?:you will|youll) regret (?:this|it)|(?:i ?will|ill) find (?:you|u)(?= and |$| wherever| anywhere)|leak (?:your|ur|her|his) (?:photos?|pictures?|pics?|chats?|videos?|nudes?)|(?:post|share|send|publish|upload) (?:your|ur) (?:photos?|pictures?|pics?|chats?|videos?) (?:everywhere|online|unless|to every|to all|to your (?:parents|family|father|mother))|or (?:i|we)(?: will|ll)? (?:post|share|send|publish|expose|upload) (?:you|your|ur)|(?:i ?will|ill) (?:post|share|publish|upload) (?:your|ur) (?:photos?|pictures?|pics?|chats?|videos?)(?! (?:from|of|in|on|to|tonight|tomorrow|today|when|after|as|if you (?:agree|like|want))))\b/,
  ],
  [
    "insult",
    /(?:^| )(?:و)?(?:يا ?)?(?:ابن|بن|يابن|بنت|ولاد|اولاد) (?:ال)?(?:كلب|كلبه|كلاب|حرام|وسخه|جزمه|قديمه|متناكه|شرموطه|هرمه|قرده|لذينه|لذين|حمار|حيوان)(?= |$)/,
  ],
  [
    "insult",
    /(?:^| )(?:كس|طيز) ?(?:ام|اخت|اهل|ابو)|(?:^| )(?:دين|روح|ابو|ام) (?:امك|اهلك|شكلك|اللي جابك|اللي خلفك)(?= |$)|(?:^| )(?:الله|ربنا) (?:يلعنك|يلعنكم|ياخدك|ياخدكم|يحرقك)(?= |$)/,
  ],
  ["threat", /(?:^| )(?:ه|ح)(?:ا)?خلص عليك(?:ي)?(?= |$)(?! (?:ال|كل|شرح|في))/],
  ["threat", /(?:^| )(?:و)?(?:ا)(?:كسر|ضرب|دبح|قتل|موت|دفن|فضح)ك(?= |$)|(?:^| )هتندمي? علي اللي(?= |$)/],
  ["threat", /\b(?:ha|7a)(?:fda7|fd7|drab|2tel|2tl|mawt|mawet|mawit|dba7|kasar|kassar)[aei]?k(?:om|o)?\b/],
  ["threat", /(?:^| )(?:ه|ح|س)(?:ا)?(?:ندمك|ربيك|وريك|دفعك التمن) (?:علي|يا|انا|مين|ازاي|تمن)(?= |$)/],
  [
    "insult",
    /\b(?:(?:yel3an|yl3an|yela3an|yen3al|ya7ra2|ye7ra2|y7ra2)(?: (?:el|deen|din))?|(?:ya)?[eiy]?bn ?el|ibn ?el|welad ?el|wlad ?el) (?:abook|abouk|abooki|ommak|omak|ommek|omek|ahlak|ahlek|kalb|sharmoota|wes5a|mara|din|deen)\b/,
  ],
  [
    "insult",
    /(?:^| )(?:اخرس|اخرسي|انجر|انجري|انقلع|انقلعي|اتنيل|تفو|طز فيك|غور في داهيه|غوري في داهيه|في ستين داهيه|انت عار|انتي عار|عديم التربيه|عديمه التربيه|قليل الادب|قليله الادب|قلات الادب|مش متربي|مش متربيه|محدش (?:بيحبك|طايقك|عايزك)|(?:كلنا|كل الناس|الكل|كلهم) (?:بنكرهك|بيكرهوك|بتكرهك|بيكرهك|بيكرهوكي|بنكرهكي)|شكلك (?:يقرف|مقرف|وسخ)|(?:زباله|حقير|حيوان|حمار) (?:انت|انتي)|مكانك (?:الزباله|في الزباله))(?= |$)/,
  ],
  [
    "insult",
    /\b(?:shut (?:the \w+ )?up|shut (?:your|ur) (?:mouth|face|trap)|(?:you|u|such a|a) fat (?:pig|cow|ass)|get lost|nobody (?:likes|wants|asked) (?:you|u)|everyone hates you|(?:piece|waste) of (?:trash|garbage|space|crap|oxygen|air)|go to hell|(?:screw|damn) you|ugly (?:pig|dog|cow|face)|your mom|you suck|(?:you|u|your (?:face|voice)) makes? me sick|what an? (?:loser|idiot|moron|clown) (?:you|u) (?:are|r)|hope (?:you|u) (?:fail|suffer|cry)|such an? (?:\w+ )?(?:stupid|dumb|ugly|pathetic|worthless) (?:girl|boy|guy|man|woman|person|kid|student)|(?:stupid|dumb|ugly) (?:girl|boy|kid))\b/,
  ],
  [
    "sexual",
    /(?:^| )(?:ابعت|ابعتي|ابعتلي|ابعتيلي|وريني|صوري|عايز|عاوز|عايزه) (?:لي )?(?:صور|صوره|صورتك|صورك|اشوف)? ?(?:جسمك|من غير هدوم|بدون ملابس|عريان|عريانه|خاصه ليكي|صدرك)/,
  ],
  ["sexual", /(?:^| )(?:انام|ينام|ننام) (?:معاكي|معاك|معايا|مع بعض)(?= |$)|\bta3a?ali (?:3andi|el ?beit|el ?sha2a)/],
  [
    "sexual",
    /(?:^| )(?:جسمك|صدرك|شفايفك) (?:حلو|جامد|نار|يجنن|جميل)|(?:^| )(?:تعالي|تعال) (?:البيت|الشقه|عندي الشقه)(?: لوحدنا| لوحدك)/,
  ],
  [
    "sexual",
    /\b(?:send (?:me )?(?:nudes?|sexy|naked|(?:a )?pics? of your (?:body|chest))|sleep with me|wanna (?:hook up|bang)|have sex with|naked (?:pics?|pictures?|photos?)|(?:pics?|pictures?|photos?|videos?) (?:of (?:you|yourself) )?without (?:your |any )?clothes|nice (?:ass|body(?! of))|suck my|your (?:body|boobs) (?:is|are|look))\b/,
  ],
  [
    "slur",
    /(?:^| )(?:يا |انت |انتي )(?:عبد|عبده)(?= (?!ال|رب)|$)|\b(?:go back to (?:your country|where you came)|your kind (?:is|are))\b/,
  ],
];

/* ------------------------------------------------------------------ numbers, emoji and shouting */

const CONTACT: readonly [RegExp, string][] = [
  [/(?<!\d)(?:\+?2|002)?01[0125](?:[ .-]?\d){8}(?!\d)/, "phone number"],
  [/(?<!\d)[23]\d{13}(?!\d)/, "national number"],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/, "email"],
];
const RUDE_EMOJI = /[\u{1F595}\u{1F346}\u{1F4A6}\u{1F351}\u{1F4A9}\u{1F608}\u{1F47F}\u{1F92C}]/u;
const EMOJI = /\p{Extended_Pictographic}/gu;
const MANY_EMOJI = 12;
const SHOUT = /[A-Z]{15,}|[!?؟]{6,}/;

/* --------------------------------------------------------------------------------- the one check */

/** The plain text of a sentence with one space between words, for what takes several words to say. */
const plainOf = (text: string) =>
  swap(joined(text).toLowerCase(), SAME_LETTER)
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\d]+/gu, " ")
    .replace(/(.)\1{2,}/gu, "$1")
    .trim();

/** Someone named in the text, and an address, are not words anybody chose. */
const MENTION = /@\[[^\]\n]{0,120}\]\([0-9a-f-]{36}\)/gi;
const ADDRESS = /https?:\/\/\S+/gi;

/** Words that only make the next one louder. */
const LOUDER = list(
  "جدا اوي قوي خالص كده بجد فعلا حقا so very really too such a an is are just totally absolutely fucking كمان برضه",
);
/** "ده" and "دي" point at things as often as at people: "دي كلاب الحراسة". */
const POINTING = list("ده دي دا دول هو هي هما da di dah");

const has = (word: Word, set: Set<string>) => word.forms.some((form) => set.has(form));
/** The word itself, without what may cling to it: "بكلب" is somebody with a dog. */
const says = (word: Word, set: Set<string>) => set.has(word.forms[0] as string);

function thrown(words: Word[], text: string): Verdict {
  for (const [i, word] of words.entries()) {
    for (const [breach, set] of THROWN) {
      if (!has(word, set)) continue;
      const before = words.slice(Math.max(0, i - 5), i);
      const near = before.findLast((w) => !says(w, LOUDER));
      const next = words[i + 1];
      // The whole of what was said is the insult: "حمار", "stupid!!", "غبي جدا".
      const alone = breach === "insult" && i === 0 && words.slice(1).every((w) => says(w, LOUDER));
      const aimed = before.filter((w) => says(w, AT));
      const thing = next !== undefined && next.typed.startsWith("ال") && aimed.every((w) => says(w, POINTING));
      const at = (aimed.length > 0 && !thing) || (/@\[/.test(text) && i === 0);
      if (!alone && !at) continue;
      // Called by it outright, and nothing else in the sentence can soften that.
      const called = near !== undefined && ["يا", "ya", "يابن"].includes(near.forms[0] as string);
      if (!called && before.some((w) => says(w, SPARED) || says(w, HAS))) continue;
      // Being tall, fat, black or of a faith is said of people without contempt. Called by it, it is contempt.
      if (breach !== "insult" && !called && !(near && list("انت انتي انتو you ur youre enta enty").has(near.forms[0] as string)))
        continue;
      return { ok: false, breach, found: word.typed };
    }
  }
  return FINE;
}

/** Words with a mark in place of a letter: f*ck, sh#t, b**ch. Compared by the letters that are left. */
const MASKED: readonly [RegExp, Breach][] = [
  [
    /(?:^|[^a-z])(?:f[*#%&@]+c?k|f[*#%&@]{2,}|sh[*#%&]+t|b[*#%&]+t?ch|a[*#%&]+hole|c[*#%&]+nt|d[*#%&]+ck|n[*#%&]+gg?[ae]r?)(?:$|[^a-z])/,
    "insult",
  ],
  [/(?:^|[^a-z])(?:p[*#%&]+rn|n[*#%&]+des?|s[*#%&]+x(?:y|ting)?)(?:$|[^a-z])/, "sexual"],
  [/(?:^|\s)(?:ك[*#%&]+س?م?ك|ش[*#%&]+موط[هة]?|خ[*#%&]+ل|ع[*#%&]+ص|م[*#%&]+ناك[هة]?)(?:$|\s)/, "insult"],
];

/** Read a piece of writing and say whether it may be sent. */
export function look(written: string, how: Manners = {}): Verdict {
  const whole = written.trim();
  if (!whole) return FINE;

  const rude = RUDE_EMOJI.exec(whole);
  if (rude) return { ok: false, breach: "emoji", found: rude[0] };
  const faces = whole.match(EMOJI)?.length ?? 0;
  if (faces > (how.long ? MANY_EMOJI : 4)) return { ok: false, breach: "emoji", found: String(faces) };

  const text = swap(
    whole.replace(MENTION, " @[ ").replace(ADDRESS, " ").replace(UNSEEN, "").normalize("NFKC").replace(DIACRITICS, ""),
    DIGITS,
  );
  const letters = text.replace(/[^\p{L}!?؟]+/gu, "");
  if (SHOUT.test(text) || SHOUT.test(letters)) return { ok: false, breach: "shouting" };
  if (!how.contact) {
    for (const [pattern, kind] of CONTACT) if (pattern.test(text)) return { ok: false, breach: "contact", found: kind };
  }

  const read = swap(text, LOOKALIKES);
  const words = wordsOf(read);
  for (const word of words)
    for (const [breach, set] of ALWAYS) if (has(word, set)) return { ok: false, breach, found: word.typed };
  const plain = plainOf(read);
  for (const [breach, pattern] of TOGETHER) {
    const hit = pattern.exec(plain);
    if (hit) return { ok: false, breach, found: hit[0].trim() };
  }
  const low = read.toLowerCase();
  for (const [pattern, breach] of MASKED) {
    const hit = pattern.exec(low);
    if (hit) return { ok: false, breach, found: hit[0].trim() };
  }
  return thrown(words, text);
}

/** True when it may be sent as it stands. */
export const polite = (written: string, how?: Manners): boolean => look(written, how).ok;
