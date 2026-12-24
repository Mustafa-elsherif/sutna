/** What the invented people of the demo say to each other. Times are minutes before now, or for what
 * is still to come, days and hours from today, so that the demo is always in the middle of a week. */

import type { CheerKind, Door, PostKind, RoomKind, Tint } from "../types.ts";

export interface RoomSeed {
  key: string;
  name: string;
  about: string;
  kind: RoomKind;
  door?: Door;
  tint: Tint;
  cover?: string;
  official?: boolean;
  only_leads?: boolean;
  owner: string;
  leads?: string[];
  members: string[];
  asked?: string[];
  invited?: string[];
}

export const ROOMS: RoomSeed[] = [
  {
    key: "robots",
    name: "نادي الروبوتات",
    about:
      "بنبني حاجات بتتحرك، وأحيانا في الاتجاه الصح.\nالاجتماع كل أحد ٣ العصر في الورشة. مش لازم تكون بتعرف حاجة قبل ما تيجي.",
    kind: "club",
    tint: "coral",
    cover: "robot",
    official: true,
    owner: "mina",
    leads: ["nour"],
    members: ["ali", "seif", "ziad", "adam", "omar", "nada", "habiba", "sherif", "lina"],
  },
  {
    key: "ml",
    name: "تعلم الآلة",
    about: "مادة د. هالة وم. دينا. الشيتات والأسئلة هنا، عشان الإجابة تفيد الكل.",
    kind: "course",
    tint: "purple",
    cover: "board",
    official: true,
    owner: "hala",
    leads: ["dina"],
    members: ["nour", "omar", "yasmine", "mariam"],
  },
  {
    key: "affairs",
    name: "شؤون الطلبة",
    about: "المواعيد والتنبيهات الرسمية. الأسئلة في التعليقات، وبنرد كلنا.",
    kind: "office",
    tint: "coral",
    official: true,
    only_leads: true,
    owner: "menna",
    leads: ["noha"],
    members: [
      "nour",
      "omar",
      "yasmine",
      "ziad",
      "salma",
      "adam",
      "farida",
      "youssef",
      "habiba",
      "mina",
      "ali",
      "nada",
      "jana",
      "seif",
      "hana",
      "mazen",
      "mariam",
      "lina",
    ],
  },
  {
    key: "class28",
    name: "ذكاء اصطناعي ٢٠٢٨",
    about: "الدفعة. اللي بيتقال هنا بيفضل هنا.",
    kind: "class",
    door: "ask",
    tint: "purple",
    cover: "desk",
    owner: "omar",
    leads: ["mariam"],
    members: ["nour", "yasmine", "dina"],
    asked: ["youssef"],
  },
  {
    key: "photo",
    name: "نادي التصوير",
    about: "عدسة واحدة كويسة وخمس ناس بيتخانقوا عليها. الموبايل يكفي وزيادة.",
    kind: "club",
    tint: "teal",
    cover: "camera",
    official: true,
    owner: "yasmine",
    leads: ["jana"],
    members: ["nour", "youssef", "habiba", "mazen", "rawan"],
  },
  {
    key: "tuesday",
    name: "كورة التلات",
    about: "كل تلات بعد آخر محاضرة. اللي يتأخر يقف جون.",
    kind: "interest",
    tint: "teal",
    cover: "football",
    owner: "omar",
    leads: ["ali"],
    members: ["mina", "ziad", "adam", "seif", "mazen", "youssef", "basem", "ahmed"],
  },
  {
    key: "netsec",
    name: "أمن الشبكات",
    about: "مادة م. باسم، ومعاها فريق الـ CTF.",
    kind: "course",
    tint: "teal",
    cover: "network",
    official: true,
    owner: "basem",
    members: ["ziad", "salma", "mazen", "farida"],
  },
  {
    key: "weather",
    name: "محطة طقس الجامعة",
    about: "محطة بنيناها بإيدينا على سطح المعامل. بتقيس الحرارة والرطوبة والريح كل دقيقة، والبيانات مفتوحة للي عايز يتعلم عليها.",
    kind: "project",
    door: "ask",
    tint: "coral",
    cover: "weather",
    owner: "nada",
    leads: ["mina"],
    members: ["habiba", "nour"],
    asked: ["hana"],
  },
  {
    key: "library",
    name: "المكتبة",
    about: "الجديد على الرفوف، ومواعيد السهر.",
    kind: "office",
    tint: "teal",
    cover: "library",
    official: true,
    only_leads: true,
    owner: "samy",
    members: ["nour", "farida", "mariam", "hana", "adam", "hala", "nada"],
  },
  {
    key: "alumni",
    name: "خريجين وشغل",
    about: "اللي اتخرج يرد على اللي لسه. وظايف، تدريب، ونصايح من غير تجميل.",
    kind: "interest",
    tint: "purple",
    cover: "caps",
    official: true,
    owner: "noha",
    leads: ["ahmed"],
    members: ["rawan", "ziad", "habiba", "salma", "jana", "omar"],
  },
  {
    key: "motion",
    name: "معمل التحريك",
    about: "٢٤ إطار في الثانية، وصبر مالوش عدد.",
    kind: "club",
    tint: "coral",
    cover: "sketch",
    owner: "jana",
    members: ["youssef", "yasmine", "seif"],
  },
  {
    key: "surprise",
    name: "مفاجأة لدكتورة هالة",
    about: "عيد ميلادها الأسبوع الجاي. محدش يقولها.",
    kind: "interest",
    door: "hidden",
    tint: "purple",
    owner: "mariam",
    members: ["omar", "yasmine"],
    invited: ["nour"],
  },
];

export interface RemarkSeed {
  by: string;
  after: number;
  words: string;
  cheers?: number;
  /** The one who asked without a name, answering in their own question. */
  asker?: boolean;
  answer?: boolean;
  replies?: RemarkSeed[];
}
export interface PostSeed {
  key?: string;
  by: string;
  ago: number;
  words: string;
  kind?: PostKind;
  room?: string;
  audience?: "class" | "program" | "school";
  hidden?: boolean;
  pictures?: string[];
  details?: Record<string, unknown>;
  poll?: { choices: [string, number][]; days: number };
  cheers?: Partial<Record<CheerKind, number>>;
  settled?: boolean;
  remarks?: RemarkSeed[];
}

const HOUR = 60;
const DAY = 24 * HOUR;

export const POSTS: PostSeed[] = [
  {
    key: "arm",
    by: "nour",
    ago: 38,
    words:
      "الدراع مسك الكوباية لأول مرة من غير ما يكسرها. المحاولة رقم ٤٧.\n\nشكرا @mina على اللحام و@seif على القابض المطبوع. #نادي_الروبوتات",
    pictures: ["robot"],
    cheers: { bravo: 9, love: 4, laugh: 1 },
    remarks: [
      { by: "mina", after: 6, words: "٤٧ من غير ما نحسب الكوبايات اللي قبل العد", cheers: 6 },
      {
        by: "hala",
        after: 11,
        words: "عايزة أشوفه في المحاضرة الجاية يا نور.",
        cheers: 5,
        replies: [{ by: "nour", after: 14, words: "هجيبه يا دكتورة، وهجيب كوبايات بلاستيك", cheers: 4 }],
      },
      { by: "seif", after: 22, words: "القابض النسخة الجاية أخف ٣٠ جرام، وبيمسك بيضة. نظريا.", cheers: 3 },
    ],
  },
  {
    key: "pointers",
    by: "adam",
    ago: 1.6 * HOUR,
    kind: "question",
    hidden: true,
    words:
      "حد تاني حاسس إنه متأخر عن الدفعة كلها في البرمجة؟ أنا سنة تانية ولسه بخاف من الـ pointers. أبدأ منين من غير ما حد يضحك عليا؟",
    cheers: { idea: 3, love: 5 },
    remarks: [
      {
        by: "farida",
        after: 9,
        answer: true,
        cheers: 8,
        words: "محدش هيضحك. تعالى المكتبة يوم الاتنين بعد العصر، بنحل مسائل سوا كل أسبوع ومعظمنا بدأ من الصفر.",
        replies: [{ by: "adam", after: 26, asker: true, words: "شكرا بجد. هاجي." }],
      },
      {
        by: "dina",
        after: 18,
        words: "ارسم الذاكرة على ورقة، وكل pointer سهم. بعد عشر مسائل السهم هيترسم في دماغك لوحده.",
        cheers: 6,
      },
      { by: "ahmed", after: 41, words: "بشتغل بقالي ست شهور ولسه برسم الأسهم على ورقة. ده مش تأخير، دي الطريقة.", cheers: 7 },
    ],
  },
  {
    by: "jana",
    ago: 3 * HOUR,
    kind: "team",
    words:
      "ستوري بورد الفيلم القصير خلص: قطة بتدور على مدرجها في أول يوم دراسة.\n\nناقصنا حد يعمل الصوت وحد يعمل الموسيقى. عندنا ميكروفون كويس وقطة متعاونة نص الوقت. #فيلم_قصير",
    pictures: ["sketch"],
    details: { seats: 2, skills: ["تصميم صوت", "موسيقى"], until: 12 },
    cheers: { love: 7, laugh: 3 },
    remarks: [
      {
        by: "mazen",
        after: 20,
        words: "أنا في الموسيقى. القطة بتحب مقام إيه؟",
        cheers: 5,
        replies: [{ by: "jana", after: 24, words: "نهاوند لما تكون جعانة", cheers: 6 }],
      },
    ],
  },
  {
    by: "samy",
    ago: 4.2 * HOUR,
    kind: "found",
    words: "لقينا آلة حاسبة على ترابيزة ٩، وعليها اسم مكتوب بخط صغير من ورا. اللي يقول الاسم ياخدها من مكتبي.",
    pictures: ["calculator"],
    details: { place: "المكتبة، الدور الأول" },
    cheers: { like: 3 },
  },
  {
    by: "farida",
    ago: 5.5 * HOUR,
    words:
      "Problem number 300 this year. It was never motivation. It was one problem before breakfast, and one friend who asks if I did it.\n\nMonday sessions at the library are open to every year and every level.",
    cheers: { bravo: 11, idea: 2 },
    remarks: [{ by: "salma", after: 30, words: "I am the friend. She once sent me a solution at 5:52 am.", cheers: 9 }],
  },
  {
    by: "omar",
    ago: 7 * HOUR,
    words: "ماتش التلات الجاي، الساعة كام يناسبكم؟ #كورة_التلات",
    poll: {
      choices: [
        ["٤ العصر", 3],
        ["٥ ونص", 9],
        ["بعد المعمل على طول", 4],
      ],
      days: 2,
    },
    cheers: { like: 4 },
    remarks: [{ by: "ali", after: 12, words: "أي ساعة غير ٤. أنا اللي بسوق.", cheers: 3 }],
  },
  {
    by: "ziad",
    ago: 9 * HOUR,
    words:
      "حقيقة من معمل النهارده: الباسورد المكتوب على ورقة تحت الكيبورد مش سر، ده إعلان.\n\nالـ CTF للمبتدئين الأسبوع ده. مفيش حاجة تخاف منها غير إنك ما تجربش. #أمن_سيبراني",
    cheers: { laugh: 12, like: 3 },
    remarks: [{ by: "basem", after: 15, words: "الورقة دي كانت بتاعتي وكانت فخ. وقع فيها تلاتة.", cheers: 14 }],
  },
  {
    by: "yasmine",
    ago: 21 * HOUR,
    words:
      "The river does not pose, and it still looks good in every frame.\n\nWalk with the photography club this Friday at four. Bring your phone, it is enough. #تصوير",
    pictures: ["felucca", "street", "lantern"],
    cheers: { love: 14, like: 3 },
    remarks: [
      {
        by: "nada",
        after: 50,
        words: "الصورة الأولى دي عايزاها خلفية",
        cheers: 2,
        replies: [{ by: "yasmine", after: 55, words: "Sent. Free, but you owe the club a walk." }],
      },
    ],
  },
  {
    by: "habiba",
    ago: 26 * HOUR,
    words:
      "أول مرة أقف وسط بنبان وأفهم الرقم اللي بنكتبه في الشيت: ١٫٦ جيجاوات مش رقم، دي أرض مبتخلصش من الألواح. الصورة من القمر الصناعي، عشان من الأرض مبيبانش آخرها.\n\nالزيارة الجاية بنجهزها لدفعة ٢٠٢٨ و٢٠٢٩. اللي عايز ييجي يقولي.",
    pictures: ["benban"],
    cheers: { love: 6, bravo: 8, idea: 3 },
    remarks: [{ by: "sherif", after: 90, words: "احسبي فاقد الكابلات من اللوح للمحول، وتعالي نتناقش فيه في السكشن.", cheers: 4 }],
  },
  {
    by: "seif",
    ago: 28 * HOUR,
    kind: "lost",
    words: "ضاعت مني مفاتيح، والميدالية خشب على شكل كرسي صغير. آخر مرة كانت معايا وأنا بقطع في الورشة.",
    details: { place: "الورشة" },
    cheers: { sad: 4 },
    remarks: [{ by: "ali", after: 60, words: "دورت تحت المنشار، ملقتش. هسأل عم حسن بكرة.", cheers: 2 }],
  },
  {
    key: "firstjob",
    by: "ahmed",
    ago: 2.1 * DAY,
    words:
      "ست شهور في أول شغل بعد التخرج. دي الحاجات اللي محدش قالهالي:\n\n١. محدش هيسألك عن الدرجات بعد أول أسبوع. هيسألوك خلصت إيه.\n٢. «مش عارف، هدور وأرد عليك» جملة محترمة جدا.\n٣. المشروع اللي عملته هنا وأنا زهقان منه هو اللي اتكلمنا عنه نص الإنترفيو.\n٤. اكتب اللي بتعمله. بعد شهر هتنساه، وبعد سنة هتحتاجه.\n\nاللي عايز يسأل عن حاجة، أنا هنا.",
    cheers: { idea: 15, love: 6, bravo: 4 },
    remarks: [
      { by: "habiba", after: 40, words: "رقم ٣ ده طمني جدا", cheers: 5 },
      {
        by: "noha",
        after: 95,
        words: "ممكن نستضيفك في يوم التوظيف تقولهم بنفسك؟",
        cheers: 6,
        replies: [{ by: "ahmed", after: 120, words: "أكيد. هلبس قميص.", cheers: 8 }],
      },
    ],
  },
  {
    by: "youssef",
    ago: 2.6 * DAY,
    words:
      "لعبة «فاضل واحد» بقى فيها سواق ميكروباص بيقولك فاضل واحد وهو فاضله خمسة.\n\nمحتاج عشر ناس يجربوا النسخة الأولى ويقولوا الحقيقة. #ألعاب",
    cheers: { laugh: 16, like: 2 },
    remarks: [{ by: "lina", after: 30, words: "أنا بعيش اللعبة دي كل يوم الصبح", cheers: 11 }],
  },
  {
    by: "hala",
    ago: 3.2 * DAY,
    words:
      "كل سنة بسأل نفس السؤال في أول محاضرة: لو الموديل دقته ٩٩٪، إيه اللي ممكن يكون غلط؟\n\nإجابة السنة دي من طالب قاعد ورا: «إن الواحد في المية ناس».\n\nدي الحاجة اللي نفسي تتخرجوا وهي معاكم.",
    cheers: { love: 21, idea: 9 },
    remarks: [
      { by: "dina", after: 25, words: "كتبتها على السبورة وسبتها.", cheers: 9 },
      { by: "mariam", after: 70, words: "القاعد ورا ده عمر، ومن ساعتها وهو قاعد قدام", cheers: 12 },
    ],
  },
  {
    by: "mina",
    ago: 3.9 * DAY,
    words: "الإشارة بعد الفلتر. ساعتين شغل عشان الخط ده يبقى هادي.\n\nمحدش يقولي إن الكهربا مش فن.",
    pictures: ["scope"],
    cheers: { love: 5, bravo: 6 },
  },
  {
    by: "lina",
    ago: 4.3 * DAY,
    kind: "question",
    words: "مدرج ٤ ده فين بالظبط؟ بقالي أسبوعين بدخل من الباب الغلط، وبقعد أول ربع ساعة في مادة مش بتاعتي.",
    cheers: { laugh: 9, love: 3 },
    settled: true,
    remarks: [
      {
        by: "adam",
        after: 8,
        answer: true,
        words: "الدور التاني، السلم اللي جنب الكافيتريا مش اللي قدامها. متزعليش، أنا قعدت شهر.",
        cheers: 10,
      },
    ],
  },
  {
    by: "nada",
    ago: 5.1 * DAY,
    words:
      "خدنا عينات مية من خمس أماكن في الحرم. كلها سليمة، والكافيتريا أقلهم أملاح.\n\nالأرقام كلها في مجموعة محطة الطقس، واللي عايز يعيد القياس بنفسه أهلا بيه.",
    pictures: ["lab"],
    cheers: { idea: 8, like: 4 },
  },
  {
    by: "mariam",
    ago: 6.2 * DAY,
    audience: "program",
    words: "ملخص تنقية البيانات في ٦ صفحات، مراجعة على شرح م. دينا. اللي يلاقي غلطة ليه قهوة.",
    pictures: ["notebook"],
    cheers: { idea: 9, love: 5 },
    remarks: [
      {
        by: "nour",
        after: 45,
        words: "صفحة ٣: ده الوسيط مش المتوسط. اتنين سكر.",
        cheers: 7,
        replies: [{ by: "mariam", after: 52, words: "اتصلحت. القهوة عندك.", cheers: 3 }],
      },
    ],
  },
  {
    by: "rawan",
    ago: 6.8 * DAY,
    words:
      "Two of us from the first class now work on the same floor. Security thinks we are sisters because we argue about indexes in the lift.\n\nIf you are graduating this year and scared: so were we. Write to me.",
    cheers: { love: 13, laugh: 5 },
  },
  {
    by: "mazen",
    ago: 8 * DAY,
    kind: "team",
    words: "حفلة آخر الترم: محتاجين إيقاع، وحد يغني ومبيزعلش لما نقوله نعيد.",
    pictures: ["guitar"],
    details: { seats: 2, skills: ["إيقاع", "غنا"], until: 20 },
    cheers: { love: 6, laugh: 2 },
  },
  {
    by: "omar",
    ago: 9.1 * DAY,
    room: "tuesday",
    words: "٤-٣، والجون الأخير كان تسلل ومحدش هيقنعني بغير كده.",
    pictures: ["pitch"],
    cheers: { laugh: 8, like: 2 },
    remarks: [{ by: "basem", after: 20, words: "راجعت اللقطة. مش تسلل. وأنا اللي دخلته.", cheers: 7 }],
  },
  {
    by: "yasmine",
    ago: 11 * DAY,
    words: "Four hours of driving, one flat tyre, and then this. #رحلات",
    pictures: ["stars", "dunes"],
    cheers: { love: 18, bravo: 2 },
    remarks: [{ by: "ali", after: 15, words: "الكاوتش كان ليه رأي في الرحلة", cheers: 6 }],
  },
  {
    by: "hana",
    ago: 13 * DAY,
    words: "عملت شيت بيحسبلك محتاج كام في الفاينل عشان تعدي. النتيجة مش دايما بتفرح، بس على الأقل بتعرف بدري.",
    cheers: { idea: 11, sad: 3, laugh: 4 },
  },
  {
    by: "salma",
    ago: 15 * DAY,
    words:
      "بلغنا عن ثغرة في موقع خدمة بيستخدموه ناس كتير، بإذنهم، وقفلوها في يومين وبعتوا شكر. الشعور ده أحسن من أي تمرين. #أمن_سيبراني",
    cheers: { bravo: 17, love: 2 },
  },
  {
    by: "seif",
    ago: 17 * DAY,
    words: "الكرسي النسخة الرابعة. اتقعد عليه ٢٠٠ مرة، وضهري شكرني.",
    pictures: ["workshop"],
    cheers: { bravo: 7, love: 3 },
  },
  {
    by: "adam",
    ago: 19 * DAY,
    words: "القطة اللي قدام المعامل دخلت سكشن البرمجة وقعدت على الكيبورد. الكود اشتغل. #مدير_الحرم",
    pictures: ["cat"],
    cheers: { laugh: 19, love: 9 },
  },

  // In the rooms.
  {
    by: "dina",
    ago: 5 * HOUR,
    room: "ml",
    kind: "notice",
    words: "شيت ٤ نزل. التسليم الأحد ١١ بالليل. اسألوا هنا مش في الرسايل، عشان الإجابة تفيد الكل.",
    cheers: { like: 3 },
  },
  {
    by: "mariam",
    ago: 4 * HOUR,
    room: "ml",
    kind: "question",
    words: "في الخطوة التالتة على السبورة: ليه قسمنا على n−1 مش n؟",
    pictures: ["board"],
    cheers: { like: 2 },
    settled: true,
    remarks: [
      {
        by: "dina",
        after: 14,
        answer: true,
        cheers: 5,
        words:
          "عشان المتوسط نفسه محسوب من نفس العينة، فبيبقى أقرب ليها من المتوسط الحقيقي، والمسافات بتطلع أصغر من اللازم. القسمة على n−1 بتعوض ده.",
      },
    ],
  },
  {
    by: "hala",
    ago: 30 * HOUR,
    room: "ml",
    words: "المناقشة الجاية عن إزاي تقرا ورقة بحثية في ساعة من غير ما تتوه. هاتوا ورقة مش فاهمينها.",
    cheers: { idea: 4, love: 1 },
  },
  {
    by: "mina",
    ago: 12 * HOUR,
    room: "robots",
    words: "الطابعة رجعت تشتغل. أول حاجة طبعناها: قطعة غيار للطابعة.",
    pictures: ["printer"],
    cheers: { laugh: 6, bravo: 3 },
    remarks: [{ by: "seif", after: 10, words: "كده بقت بتعالج نفسها", cheers: 4 }],
  },
  {
    by: "ali",
    ago: 2.4 * DAY,
    room: "robots",
    words: "قطعنا قاعدة الدراع. شكرا لعم حسن في الورشة على الصبر.",
    pictures: ["sparks"],
    cheers: { bravo: 5 },
  },
  {
    by: "nour",
    ago: 6.5 * DAY,
    room: "robots",
    words: "محتاجين حد بيعرف يكتب بالعربي حلو يوثق اللي بنعمله. ماينفعش كل ده يفضل في دماغنا.",
    cheers: { like: 4 },
    remarks: [
      {
        by: "lina",
        after: 35,
        words: "ممكن أجرب؟ لسه مبعرفش في الكهربا حاجة",
        replies: [{ by: "mina", after: 40, words: "دي أحسن مؤهلات. هتسألي الأسئلة الصح.", cheers: 6 }],
      },
    ],
  },
  {
    by: "basem",
    ago: 10 * HOUR,
    room: "netsec",
    kind: "notice",
    words: "الـ CTF مفتوح لكل البرامج مش الأمن بس. الأسئلة بتبدأ من «إيه هو الـ terminal».",
    cheers: { like: 4 },
  },
  {
    by: "ziad",
    ago: 3 * DAY,
    room: "netsec",
    words: "رتبنا الراك. قبل كده كان مكرونة، ودلوقتي مكرونة مترتبة.",
    pictures: ["network"],
    cheers: { laugh: 5 },
  },
  {
    by: "nada",
    ago: 20 * HOUR,
    room: "weather",
    words: "أعلى سرعة ريح من ساعة ما ركبناها: امبارح الساعة ٣. الحساس لسه مكانه، ودي أخبار كويسة.",
    pictures: ["weather"],
    cheers: { bravo: 3 },
  },
  {
    by: "menna",
    ago: 1.2 * HOUR,
    room: "affairs",
    kind: "notice",
    words: "مكتب شؤون الطلبة في أسبوعين الامتحانات: كل يوم من ٩ لـ٥، والخميس لحد ١ بس. بدل فاقد الكارنيه محتاج صورة واحدة.",
    cheers: { like: 7 },
    remarks: [
      {
        by: "lina",
        after: 15,
        words: "الصورة خلفية بيضا ولا أي خلفية؟",
        replies: [{ by: "menna", after: 19, words: "بيضا، ومن غير نضارة شمس. حصلت قبل كده.", cheers: 8 }],
      },
    ],
  },
  {
    by: "samy",
    ago: 1.9 * DAY,
    room: "library",
    kind: "notice",
    words: "المكتبة سهرانة لحد ١٠ بالليل لحد آخر يوم امتحانات. فيه شاي، ومفيش كلام.",
    pictures: ["library"],
    cheers: { love: 8 },
  },
  {
    by: "noha",
    ago: 3.5 * DAY,
    room: "alumni",
    kind: "notice",
    words: "يوم التوظيف اتحدد. جهزوا مشروع واحد تعرفوا تحكوه في دقيقتين. السيرة الذاتية هنراجعها مع اللي عايز كل أربع.",
    cheers: { idea: 6 },
  },
  {
    by: "yasmine",
    ago: 4.6 * DAY,
    room: "photo",
    words: "تحدي الأسبوع: صورة فيها مصدر نور واحد بس.",
    pictures: ["lantern"],
    cheers: { love: 4 },
  },
  {
    by: "omar",
    ago: 8.5 * HOUR,
    room: "class28",
    words: "نراجع سوا قبل الميدتيرم؟",
    poll: {
      choices: [
        ["السبت في المكتبة", 2],
        ["الجمعة أونلاين", 1],
      ],
      days: 3,
    },
    cheers: { like: 2 },
  },
  {
    by: "jana",
    ago: 7.4 * DAY,
    room: "motion",
    words: "مشية القطة خدت ٣٢ رسمة. القطة الحقيقية خدت ثانيتين.",
    pictures: ["sketch"],
    cheers: { love: 3 },
  },

  // Older, so that the weeks behind are not empty.
  {
    by: "omar",
    ago: 23 * DAY,
    words: "الكافيتريا رجعت الطعمية. ده الخبر.",
    cheers: { love: 12, laugh: 4 },
    remarks: [
      { by: "ali", after: 5, words: "أنا في الطابور" },
      { by: "mazen", after: 9, words: "احجزلي" },
    ],
  },
  {
    by: "ahmed",
    ago: 26 * DAY,
    words: "رجعت زيارة للحرم النهارده. لسه ترابيزتنا في المكتبة عليها نفس الخدش.",
    cheers: { love: 9 },
    remarks: [{ by: "samy", after: 30, words: "مش هنغيرها.", cheers: 7 }],
  },
  {
    by: "farida",
    ago: 30 * DAY,
    words: "Regional contest: we did not win. We solved one more than last year, and ate very well.",
    cheers: { bravo: 13 },
    remarks: [{ by: "hala", after: 40, words: "One more is the whole idea.", cheers: 5 }],
  },
  {
    by: "habiba",
    ago: 34 * DAY,
    words: "اللوح اللي على سطح المعامل ولّد النهارده كفاية يشغل شاشات معمل ٢ كله لمدة ساعة.",
    cheers: { bravo: 6 },
    remarks: [{ by: "mina", after: 14, words: "وشاحن موبايلي" }],
  },
  { by: "ziad", ago: 38 * DAY, words: "أول مرة ألاقي flag من غير ما أبص على الحل. ٣ ساعات وشاي.", cheers: { bravo: 8 } },
  {
    by: "nada",
    ago: 41 * DAY,
    words: "حد عنده كتاب كيمياء تحليلية يسلفهولي أسبوع؟",
    kind: "question",
    settled: true,
    remarks: [{ by: "samy", after: 20, answer: true, words: "على رف ٥٤٣، نسختين.", cheers: 3 }],
  },
  {
    by: "seif",
    ago: 45 * DAY,
    words: "النسخة التالتة من الكرسي اتكسرت. اتعلمت حاجة عن الخشب، وحاجة عن الجاذبية.",
    cheers: { laugh: 11 },
  },
  {
    by: "yasmine",
    ago: 49 * DAY,
    words: "New term, same light through the library window at four.",
    cheers: { love: 7 },
    remarks: [{ by: "mariam", after: 12, words: "بشوفه كل يوم ومصورتوش" }],
  },
];

export interface EventSeed {
  key: string;
  by: string;
  room?: string;
  title: string;
  about: string;
  place: string;
  /** Days from today, and the hour. "soon" is later today, or tomorrow when today is nearly over. */
  on: number | "soon";
  from: number;
  hours: number;
  seats?: number;
  cover?: string;
  tint: Tint;
  going: string[];
  maybe?: string[];
  came?: string[];
}

export const EVENTS: EventSeed[] = [
  {
    key: "paper",
    by: "hala",
    room: "ml",
    title: "إزاي تقرا ورقة بحثية في ساعة",
    about:
      "هنقرا ورقة واحدة سوا، من العنوان لحد المراجع، ونتفق نسيب إيه ونرجع لإيه.\n\nهات ورقة مش فاهمها. لو كلنا مش فاهمين نفس الورقة يبقى دي اللي هنبدأ بيها.",
    place: "قاعة المناقشة، المكتبة",
    on: "soon",
    from: 15,
    hours: 1.5,
    seats: 25,
    cover: "books",
    tint: "purple",
    going: ["mariam", "omar", "yasmine", "dina", "rawan", "farida"],
    maybe: ["nour"],
  },
  {
    key: "solder",
    by: "mina",
    room: "robots",
    title: "أول دايرة ليك: ورشة لحام",
    about: "تطلع منها بدايرة بتنور في إيدك. الأدوات علينا، والكهربا آمنة ٥ فولت.\n\nالبس حاجة بكم طويل، واربطي شعرك لو طويل.",
    place: "معمل الإلكترونيات ٢",
    on: 1,
    from: 14,
    hours: 2,
    seats: 14,
    cover: "solder",
    tint: "coral",
    going: ["nour", "lina", "adam", "nada", "ali", "seif", "hana", "youssef", "habiba", "ziad", "jana"],
  },
  {
    key: "ctf",
    by: "basem",
    room: "netsec",
    title: "CTF للمبتدئين: أربع ساعات",
    about:
      "فرق من اتنين لتلاتة. الأسئلة بتبدأ من الصفر وبتخلص عند حاجة محدش حلها السنة اللي فاتت.\n\nفيه بيتزا، وده كان شرط الفريق.",
    place: "معمل الشبكات",
    on: 4,
    from: 12,
    hours: 4,
    seats: 9,
    cover: "network",
    tint: "teal",
    going: ["ziad", "salma", "mazen", "farida", "adam", "hana", "omar", "lina", "youssef"],
    maybe: ["mina"],
  },
  {
    key: "match",
    by: "omar",
    room: "tuesday",
    title: "حاسبات ضد كهربا",
    about: "الخسران بيعزم على عصير. النتيجة التاريخية: ٦-٥ لينا.",
    place: "الملعب",
    on: 5,
    from: 17,
    hours: 1.5,
    cover: "pitch",
    tint: "teal",
    going: ["ali", "mina", "ziad", "adam", "basem", "seif", "mazen", "ahmed"],
  },
  {
    key: "stars",
    by: "yasmine",
    room: "photo",
    title: "ليلة رصد وتصوير في الصحرا",
    about:
      "نص ساعة من الحرم والنور بيختفي. تليسكوب واحد، وتلات حوامل كاميرا، وشاي على الفحم.\n\nالأتوبيس بيتحرك ٦ ونص من بوابة ٢، وبيرجع الكل لحد مدينة نصر.",
    place: "بوابة ٢، وبعدها الصحرا",
    on: 9,
    from: 18.5,
    hours: 5,
    seats: 40,
    cover: "stars",
    tint: "purple",
    going: ["nour", "jana", "youssef", "habiba", "mazen", "nada", "hana", "mariam", "omar", "salma", "lina"],
  },
  {
    key: "jobs",
    by: "noha",
    room: "alumni",
    title: "يوم التوظيف ٢٠٢٧",
    about: "شركات من العاشر والقاهرة، ودفعة ٢٠٢٦ بتحكي عن أول ست شهور شغل.\n\nمراجعة السيرة الذاتية من ٩ لـ١١ من غير ميعاد.",
    place: "القاعة الكبيرة",
    on: 24,
    from: 10,
    hours: 6,
    seats: 300,
    cover: "caps",
    tint: "purple",
    going: ["ahmed", "rawan", "habiba", "ziad", "salma", "jana", "menna"],
  },
  {
    key: "siwa",
    by: "yasmine",
    room: "photo",
    title: "رحلة سيوة",
    about: "تلات أيام، ملح ونخل ونجوم.",
    place: "سيوة",
    on: -13,
    from: 6,
    hours: 60,
    cover: "dunes",
    tint: "coral",
    going: ["ali", "nour", "habiba", "mazen", "jana", "omar"],
    came: ["ali", "nour", "habiba", "mazen", "jana"],
  },
  {
    key: "show",
    by: "jana",
    room: "motion",
    title: "عرض أفلام معمل التحريك",
    about: "خمس أفلام، أطولهم دقيقتين.",
    place: "مدرج ٤",
    on: -20,
    from: 16,
    hours: 1.5,
    seats: 80,
    cover: "sketch",
    tint: "coral",
    going: ["yasmine", "youssef", "seif", "nour", "lina", "hala", "mariam", "hana", "adam"],
    came: ["yasmine", "youssef", "seif", "nour", "hala", "mariam", "adam"],
  },
];

export interface HoursSeed {
  by: string;
  on: number;
  at: number;
  minutes: number;
  many: number;
  place: string;
  words?: string;
  /** The turn, who took it, and what for. */
  taken: [number, string, string?][];
}
export const HOURS: HoursSeed[] = [
  {
    by: "hala",
    on: 1,
    at: 11,
    minutes: 15,
    many: 4,
    place: "مكتب ٢١٤، الدور التاني",
    words: "هات الكود أو الورقة معاك. مفيش سؤال صغير.",
    taken: [
      [1, "nour", "مشروع الدراع، وإزاي أقيسه"],
      [2, "omar", "درجة العملي"],
    ],
  },
  {
    by: "hala",
    on: 8,
    at: 11,
    minutes: 15,
    many: 4,
    place: "مكتب ٢١٤، الدور التاني",
    words: "هات الكود أو الورقة معاك. مفيش سؤال صغير.",
    taken: [[0, "yasmine", "a letter of recommendation"]],
  },
  {
    by: "dina",
    on: 2,
    at: 13,
    minutes: 20,
    many: 6,
    place: "معمل الذكاء الاصطناعي",
    words: "مراجعة قبل الكويز. ينفع تيجوا اتنين اتنين.",
    taken: [
      [0, "lina"],
      [1, "mariam", "الـ backpropagation من الأول"],
      [4, "hana"],
    ],
  },
  { by: "basem", on: 3, at: 12, minutes: 30, many: 3, place: "معمل الشبكات", taken: [[0, "ziad", "كابل بيكدب"]] },
];

export interface RideSeed {
  by: string;
  way: "to" | "from";
  area: string;
  spot: string;
  on: number | "soon";
  at: number;
  seats: number;
  for_women?: boolean;
  words?: string;
  riders?: [string, "in" | "asked", string?][];
}
export const RIDES: RideSeed[] = [
  {
    by: "ali",
    way: "to",
    area: "مدينة نصر",
    spot: "أول عباس العقاد، قدام المكتبة",
    on: 1,
    at: 7.25,
    seats: 4,
    words: "بنقسم البنزين. بقف خمس دقايق بس.",
    riders: [
      ["nour", "in"],
      ["omar", "in"],
      ["lina", "asked", "ينفع أركب من آخر الشارع؟"],
    ],
  },
  {
    by: "habiba",
    way: "to",
    area: "التجمع",
    spot: "بوابة المول الشرقية",
    on: 1,
    at: 7.5,
    seats: 3,
    for_women: true,
    riders: [["yasmine", "in"]],
  },
  {
    by: "sherif",
    way: "to",
    area: "العبور",
    spot: "نادي العبور، البوابة الرئيسية",
    on: 1,
    at: 8,
    seats: 2,
    words: "الراديو على الأخبار.",
  },
  {
    by: "mazen",
    way: "from",
    area: "مصر الجديدة",
    spot: "الجراج، صف ج",
    on: "soon",
    at: 16.5,
    seats: 3,
    riders: [["mariam", "in"]],
  },
  { by: "hana", way: "from", area: "الزقازيق", spot: "بوابة ١", on: 1, at: 15.75, seats: 4, words: "كل يوم في نفس الميعاد." },
  {
    by: "ahmed",
    way: "to",
    area: "الإسماعيلية",
    spot: "ميدان الممر",
    on: 3,
    at: 6.75,
    seats: 3,
    words: "رايح المصنع، والجامعة على الطريق.",
  },
];

export interface MomentSeed {
  by: string;
  class_of: number;
  /** The day itself, or how many days before today. */
  on: string | number;
  picture: string;
  words: string;
  loves: number;
  event?: string;
}
export const MOMENTS: MomentSeed[] = [
  {
    by: "yasmine",
    class_of: 2028,
    on: 11,
    picture: "stars",
    words: "الساعة ٢ بالليل. محدش كان عايز ينام.",
    loves: 17,
    event: "siwa",
  },
  { by: "nour", class_of: 2028, on: 12, picture: "dunes", words: "العربية وصلت قبلنا", loves: 9, event: "siwa" },
  { by: "omar", class_of: 2028, on: 9, picture: "pitch", words: "آخر نور قبل الماتش", loves: 6 },
  { by: "adam", class_of: 2029, on: 19, picture: "cat", words: "مدير الحرم في جولة تفتيش", loves: 21 },
  { by: "mina", class_of: 2028, on: 52, picture: "solder", words: "أول ورشة نعملها لغيرنا", loves: 8 },
  { by: "nour", class_of: 2028, on: 365, picture: "laptop", words: "الساعة ١١ بالليل، والمشروع التسليم بكرة", loves: 12 },
  { by: "omar", class_of: 2028, on: "2025-05-20", picture: "tea", words: "شاي ما بعد آخر امتحان", loves: 10 },
  { by: "yasmine", class_of: 2028, on: "2025-03-09", picture: "lantern", words: "أول رمضان لينا في الجامعة", loves: 19 },
  { by: "mariam", class_of: 2028, on: "2024-10-06", picture: "hall", words: "المدرج قبل أول محاضرة في حياتنا", loves: 23 },
  { by: "habiba", class_of: 2027, on: "2026-11-24", picture: "benban", words: "بنبان", loves: 11 },
  { by: "jana", class_of: 2027, on: "2026-04-14", picture: "sketch", words: "ترابيزة معمل التحريك، زي ما سبناها", loves: 7 },
  { by: "ziad", class_of: 2027, on: "2025-11-02", picture: "chess", words: "بطولة الشطرنج. خسرت من معيد.", loves: 6 },
  { by: "nada", class_of: 2029, on: "2026-10-18", picture: "koshary", words: "أول غدا للدفعة", loves: 14 },
  { by: "hana", class_of: 2029, on: "2025-10-12", picture: "desk", words: "أول أسبوع. كل حاجة لسه نضيفة.", loves: 5 },
  { by: "ahmed", class_of: 2026, on: "2026-07-02", picture: "caps", words: "أول دفعة. إحنا.", loves: 48 },
  { by: "ahmed", class_of: 2026, on: "2026-06-25", picture: "sunset", words: "آخر غروب من سطح المعامل", loves: 27 },
  { by: "rawan", class_of: 2026, on: "2025-08-29", picture: "alex", words: "إسكندرية بعد التدريب", loves: 16 },
  { by: "rawan", class_of: 2026, on: "2023-11-17", picture: "sinai", words: "٣ الصبح، ٧٥٠ سلمة، وروان بتشتكي", loves: 22 },
];

export interface LetterSeed {
  by: string;
  class_of: number;
  title: string;
  words: string;
  /** Days from today, or a day. */
  opens: number | string;
  written: number;
  tint: Tint;
  picture?: string;
}
export const LETTERS: LetterSeed[] = [
  {
    by: "ahmed",
    class_of: 2028,
    title: "لما توصلوا لنص الطريق",
    opens: 0,
    written: 190,
    tint: "coral",
    picture: "sunset",
    words:
      "بكتب ده بعد التخرج بأسبوع، وبقفله لحد ما تبقوا في نص سنة تالتة.\n\nدلوقتي غالبا حد فيكم بيفكر يسيب، وحد تاني فاكر إنه لوحده اللي مش فاهم. إحنا كنا كده بالظبط، في نفس الشهر ده.\n\nاللي نفعنا مش إننا كنا شاطرين. نفعنا إننا كنا بنسأل بعض.\n\nترابيزة ٩ في المكتبة بتتهز. حطوا ورقة تحت رجلها الشمال.",
  },
  { by: "hala", class_of: 2028, title: "ليوم تخرجكم", opens: "2028-07-01", written: 60, tint: "purple", words: "تتفتح يومها." },
  {
    by: "nour",
    class_of: 2032,
    title: "للي قاعد مكاني في معمل ٣",
    opens: "2031-10-01",
    written: 22,
    tint: "teal",
    words: "تتفتح يومها.",
  },
  {
    by: "mariam",
    class_of: 2028,
    title: "إحنا بعد عشر سنين",
    opens: "2036-06-30",
    written: 31,
    tint: "coral",
    words: "تتفتح يومها.",
  },
  {
    by: "ahmed",
    class_of: 2026,
    title: "سنة بعد التخرج",
    opens: "2027-07-02",
    written: 170,
    tint: "purple",
    words: "تتفتح يومها.",
  },
  {
    by: "adam",
    class_of: 2029,
    title: "لآدم اللي عرف يستخدم الـ pointers",
    opens: "2027-06-15",
    written: 12,
    tint: "teal",
    words: "تتفتح يومها.",
  },
];

export interface ChatSeed {
  title?: string;
  people: string[];
  /** Those who have not accepted it. */
  strangers?: string[];
  lines: [by: string, ago: number, words: string][];
  /** Up to when each has read, in minutes before now. Others have read everything. */
  read?: Record<string, number>;
}
export const CHATS: ChatSeed[] = [
  {
    people: ["nour", "omar"],
    read: { nour: 13 },
    lines: [
      ["omar", 1500, "الدراع شغال ولا لسه بيكسر؟"],
      ["nour", 1490, "بيكسر بثقة أكبر"],
      ["omar", 1488, "تقدم"],
      ["nour", 34, "اشتغل!! بص على البوست"],
      ["omar", 12, "شفته. مبروك يا وحش"],
      ["omar", 11, "بكرة ٧ وربع مع علي؟"],
    ],
  },
  {
    title: "شلة المكتبة",
    people: ["nour", "mariam", "yasmine", "omar"],
    read: { nour: 55, omar: 20 },
    lines: [
      ["mariam", 210, "ترابيزة ٩ محجوزة لينا من ٤"],
      ["yasmine", 200, "Bringing snacks. Quiet snacks."],
      ["omar", 60, "إيه هو الأكل الهادي"],
      ["yasmine", 52, "Dates"],
      ["mariam", 50, "ينفع"],
      ["mariam", 24, "حد فهم آخر سؤال في الشيت؟"],
    ],
  },
  {
    people: ["nour", "hala"],
    lines: [
      ["nour", 2900, "مساء الخير يا دكتورة، ينفع أعمل مشروع المادة على الدراع؟"],
      ["hala", 2840, "مساء النور يا نور. ينفع جدا، بس عايزة سؤال مش استعراض: إيه اللي مش عارفاه وهتعرفيه في الآخر؟"],
      ["nour", 2800, "بيغلط أكتر في الأكل المتشابه ولا في النور الوحش؟"],
      ["hala", 2790, "ده سؤال حلو. ابدئي."],
    ],
  },
  {
    people: ["lina", "nour"],
    strangers: ["nour"],
    read: { nour: 9999 },
    lines: [["lina", 95, "مساء الخير، أنا لينا سنة أولى. ينفع آجي اجتماع الروبوتات من غير ما أكون بعرف حاجة؟"]],
  },
  {
    people: ["hala", "dina"],
    read: { hala: 200 },
    lines: [
      ["dina", 400, "شيت ٤ جاهز، تبصي عليه؟"],
      ["hala", 380, "تمام. خففي السؤال الأخير شوية."],
      ["dina", 180, "خففته. نزل."],
    ],
  },
  {
    people: ["ahmed", "noha"],
    lines: [
      ["noha", 2900, "أهلا يا أحمد. محتاجينك عشر دقايق في يوم التوظيف."],
      ["ahmed", 2880, "عيوني. أتكلم عن إيه؟"],
      ["noha", 2870, "عن أول غلطة عملتها في الشغل."],
      ["ahmed", 2860, "عشر دقايق مش هيكفوا"],
    ],
  },
  { people: ["menna", "noha"], read: { menna: 300 }, lines: [["noha", 280, "فيه بلاغات جديدة على المكتب، تبصي معايا؟"]] },
];

/** Who thanked whom, and for what. */
export const THANKS: { by: string; to: string; words: string; skill?: string; ago: number }[] = [
  { by: "hala", to: "nour", words: "شرحت الـ gradient descent لزمايلها أحسن ما شرحته أنا.", skill: "شرح", ago: 12 },
  { by: "sherif", to: "mina", words: "أول طالب يقيس قبل ما يلحم.", skill: "إلكترونيات", ago: 20 },
  { by: "dina", to: "mariam", words: "بياناتها نضيفة، وأسئلتها أنضف.", skill: "تنقية البيانات", ago: 9 },
  { by: "samy", to: "farida", words: "رتبت رف البرمجة من غير ما حد يطلب.", ago: 33 },
  { by: "sherif", to: "nour", words: "سألت سؤال وقف السكشن ربع ساعة، وكان معاها حق.", ago: 41 },
  { by: "basem", to: "salma", words: "بتكتب تقرير الثغرة كأنها بتحكي حكاية.", skill: "كتابة تقارير", ago: 14 },
];

export const PROJECTS: {
  by: string;
  title: string;
  about: string;
  year: number;
  picture?: string;
  mates: string[];
  link?: string;
}[] = [
  {
    by: "nour",
    title: "دراع بيقدم الأكل",
    about: "دراع آلي بكاميرا واحدة بيفرق بين سبع أكلات مصرية وبيمسك الطبق من مكانه الصح. النسخة دي بتغلط في البصارة.",
    year: 2026,
    picture: "robot",
    mates: ["mina", "seif"],
    link: "https://example.com/arm",
  },
  {
    by: "nour",
    title: "مين في الصف؟",
    about: "بيعد الناس في طابور الكافيتريا من غير ما يحفظ وش حد، وبيقولك تنزل إمتى.",
    year: 2025,
    mates: ["omar"],
  },
  {
    by: "mina",
    title: "محطة طقس الجامعة",
    about: "حرارة ورطوبة وريح كل دقيقة، بلوحة ESP32 وطاقة شمسية.",
    year: 2026,
    picture: "weather",
    mates: ["nada", "habiba"],
  },
  {
    by: "jana",
    title: "فيلم: مدرج ٤",
    about: "قطة في أول يوم جامعة. دقيقتين ونص، مرسومين بالإيد.",
    year: 2026,
    picture: "sketch",
    mates: ["yasmine"],
  },
  {
    by: "youssef",
    title: "فاضل واحد",
    about: "لعبة عن أصعب قرار في اليوم: تركب ولا تستنى اللي بعده.",
    year: 2026,
    mates: ["jana"],
  },
  {
    by: "ahmed",
    title: "تحكم في خط تعبئة",
    about: "مشروع سنة رابعة مع مصنع في العاشر. الخط لسه شغال بيه.",
    year: 2026,
    mates: [],
  },
  {
    by: "seif",
    title: "كرسي المكتبة",
    about: "كرسي خشب بيتفك في شنطة، مصمم لتلات ساعات مذاكرة.",
    year: 2026,
    picture: "workshop",
    mates: [],
  },
];

/** An account that sells answers, which the moderators have to look at. */
export const TROUBLE = {
  seller: {
    name: "خدمات طلابية",
    listed: "Student Services 1",
    words: "حلول واجبات جاهزة لكل المواد وتسليم في نفس اليوم. الأسعار في الخاص.",
  },
  unkind: "هو بتاع كهربا اللي صوته عالي ده لسه بييجي المكتبة ليه؟",
};
