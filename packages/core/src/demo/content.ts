/** What the invented people of the demo say to each other. Times are minutes before now, or for what
 * is still to come, days and hours from today, so that the demo is always in the middle of a week. */

import type { CheerKind, Door, PostKind, RoomKind, StoryTint, Tint } from "../types.ts";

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
      "نبني أشياء تتحرك، وأحيانًا في الاتجاه الصحيح.\nالاجتماع كل أحد الثالثة عصرًا في الورشة، ولا يلزم أن تعرف شيئًا قبل حضورك.",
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
    about: "مقرر د. هالة وم. دينا. الأوراق والأسئلة هنا، حتى تعمّ الفائدة بالإجابة على الجميع.",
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
    about: "المواعيد والإعلانات الرسمية. اطرح أسئلتك في التعليقات، ونجيب عليها جميعًا.",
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
    about: "مجموعة الدفعة. ما يُقال هنا يبقى هنا.",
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
    about: "عدسة جيدة واحدة وخمسة يتنازعون عليها. هاتفك يكفي ويزيد.",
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
    name: "كرة الثلاثاء",
    about: "كل ثلاثاء بعد آخر محاضرة. من يتأخر يقف في المرمى.",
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
    about: "مقرر م. باسم، ومعه فريق الـ CTF.",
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
    about:
      "محطة بنيناها بأيدينا على سطح المعامل. تقيس الحرارة والرطوبة والرياح كل دقيقة، وبياناتها متاحة لكل من يريد التعلم عليها.",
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
    about: "الجديد على الرفوف، ومواعيد الفتح المتأخر.",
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
    name: "الخريجون وسوق العمل",
    about: "الخريجون يجيبون عن أسئلة من لم يتخرج بعد: وظائف، وتدريب، ونصائح بلا تجميل.",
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
    about: "٢٤ إطارًا في الثانية، وصبر بلا حدود.",
    kind: "club",
    tint: "coral",
    cover: "sketch",
    owner: "jana",
    members: ["youssef", "yasmine", "seif"],
    invited: ["nour"],
  },
];

export interface RemarkSeed {
  by: string;
  after: number;
  words: string;
  cheers?: number;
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
  pictures?: string[];
  poll?: { choices: [string, number][]; days: number };
  cheers?: Partial<Record<CheerKind, number>>;
  closed?: boolean;
  pinned?: boolean;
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
      "أمسك الذراع الكوب لأول مرة دون أن يكسره، في المحاولة رقم ٤٧.\n\nشكرًا @mina على اللحام، و@seif على القابض المطبوع. #نادي_الروبوتات",
    pictures: ["robot"],
    pinned: true,
    cheers: { bravo: 9, love: 4, laugh: 1 },
    remarks: [
      { by: "mina", after: 6, words: "٤٧ دون حساب الأكواب التي سبقت العد", cheers: 6 },
      {
        by: "hala",
        after: 11,
        words: "أريد أن أراه في المحاضرة القادمة يا نور.",
        cheers: 5,
        replies: [{ by: "nour", after: 14, words: "سأحضره يا دكتورة، ومعه أكواب بلاستيكية", cheers: 4 }],
      },
      { by: "seif", after: 22, words: "النسخة القادمة من القابض أخف بثلاثين جرامًا، وتمسك بيضة. نظريًا.", cheers: 3 },
    ],
  },
  {
    key: "pointers",
    by: "adam",
    ago: 1.6 * HOUR,
    kind: "question",
    words:
      "هل يشعر أحد غيري بأنه متأخر عن الدفعة كلها في البرمجة؟ أنا في السنة الثانية وما زلت أخشى الـ pointers. من أين أبدأ دون أن يسخر مني أحد؟",
    cheers: { idea: 3, love: 5 },
    remarks: [
      {
        by: "farida",
        after: 9,
        answer: true,
        cheers: 8,
        words: "لن يسخر منك أحد. تعال إلى المكتبة يوم الاثنين بعد العصر؛ نحل المسائل معًا كل أسبوع، ومعظمنا بدأ من الصفر.",
        replies: [{ by: "adam", after: 26, words: "شكرًا جزيلًا. سأحضر." }],
      },
      {
        by: "dina",
        after: 18,
        words: "ارسم الذاكرة على ورقة، وكل pointer سهم. بعد عشر مسائل سيرتسم السهم في ذهنك وحده.",
        cheers: 6,
      },
      {
        by: "ahmed",
        after: 41,
        words: "أعمل منذ ستة أشهر وما زلت أرسم الأسهم على ورقة. هذا ليس تأخرًا، بل هو الأسلوب نفسه.",
        cheers: 7,
      },
    ],
  },
  {
    by: "jana",
    ago: 3 * HOUR,
    words:
      "اكتمل الـ storyboard للفيلم القصير: قطة تبحث عن مدرجها في أول يوم دراسي.\n\nينقصنا من يتولى تصميم الصوت ومن يضع الموسيقى. لدينا ميكروفون جيد، وقطة متعاونة نصف الوقت. #فيلم_قصير",
    pictures: ["sketch"],
    cheers: { love: 7, laugh: 3 },
    remarks: [
      {
        by: "mazen",
        after: 20,
        words: "أتولى الموسيقى. أي مقام تحب القطة؟",
        cheers: 5,
        replies: [{ by: "jana", after: 24, words: "نهاوند حين تجوع", cheers: 6 }],
      },
    ],
  },
  {
    by: "samy",
    ago: 4.2 * HOUR,
    words:
      "وجدنا آلة حاسبة على الطاولة رقم ٩، وعليها اسم مكتوب بخط صغير من الخلف. من يذكر الاسم يستلمها من مكتبي في الدور الأول. #مفقودات",
    pictures: ["calculator"],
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
    words: "مباراة الثلاثاء القادم: أي موعد يناسبكم؟ #كرة_الثلاثاء",
    poll: {
      choices: [
        ["الرابعة عصرًا", 3],
        ["الخامسة والنصف", 9],
        ["عقب المعمل مباشرة", 4],
      ],
      days: 2,
    },
    cheers: { like: 4 },
    remarks: [{ by: "ali", after: 12, words: "أي موعد غير الرابعة. أنا من يقود.", cheers: 3 }],
  },
  {
    by: "ziad",
    ago: 9 * HOUR,
    words:
      "درس من معمل اليوم: كلمة المرور المكتوبة على ورقة تحت لوحة المفاتيح ليست سرًا، بل إعلان.\n\nمسابقة الـ CTF للمبتدئين هذا الأسبوع. لا شيء يستحق الخوف سوى ألا تجرب. #أمن_سيبراني",
    cheers: { laugh: 12, like: 3 },
    remarks: [{ by: "basem", after: 15, words: "تلك الورقة كانت لي، وكانت فخًا. وقع فيه ثلاثة.", cheers: 14 }],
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
        words: "أريد الصورة الأولى خلفية لشاشتي",
        cheers: 2,
        replies: [{ by: "yasmine", after: 55, words: "Sent. Free, but you owe the club a walk." }],
      },
    ],
  },
  {
    by: "habiba",
    ago: 26 * HOUR,
    words:
      "أول مرة أقف وسط بنبان وأفهم الرقم الذي نكتبه في الأوراق: ١٫٦ جيجاوات ليست رقمًا، بل أرض لا تنتهي ألواحها. الصورة من القمر الصناعي، لأن المدى لا يُرى من الأرض.\n\nنجهز الزيارة القادمة لدفعتي ٢٠٢٨ و٢٠٢٩. من يرغب في الحضور فليخبرني.",
    pictures: ["benban"],
    cheers: { love: 6, bravo: 8, idea: 3 },
    remarks: [{ by: "sherif", after: 90, words: "احسبي الفاقد في الكابلات من اللوح إلى المحول، ولنناقشه في السكشن.", cheers: 4 }],
  },
  {
    by: "seif",
    ago: 28 * HOUR,
    words: "فقدت مفاتيحي، وميداليتها من الخشب على هيئة كرسي صغير. آخر مرة كانت معي أثناء القطع في الورشة. #مفقودات",
    cheers: { sad: 4 },
    remarks: [{ by: "ali", after: 60, words: "بحثت تحت المنشار فلم أجدها. سأسأل عم حسن غدًا.", cheers: 2 }],
  },
  {
    key: "firstjob",
    by: "ahmed",
    ago: 2.1 * DAY,
    words:
      "ستة أشهر في أول وظيفة بعد التخرج. هذه أمور لم يخبرني بها أحد:\n\n١. لن يسألك أحد عن درجاتك بعد الأسبوع الأول، بل عما أنجزته.\n٢. «لا أعرف، سأبحث وأعود إليك» جملة محترمة للغاية.\n٣. المشروع الذي أنجزته هنا وأنا ضجِر منه هو ما دار حوله نصف المقابلة.\n٤. وثّق ما تعمله. ستنساه بعد شهر، وستحتاجه بعد عام.\n\nمن لديه سؤال فأنا هنا.",
    cheers: { idea: 15, love: 6, bravo: 4 },
    remarks: [
      { by: "habiba", after: 40, words: "النقطة الثالثة طمأنتني كثيرًا", cheers: 5 },
      {
        by: "noha",
        after: 95,
        words: "هل يمكننا استضافتك في يوم التوظيف لتقولها بنفسك؟",
        cheers: 6,
        replies: [{ by: "ahmed", after: 120, words: "بالتأكيد. وسأرتدي قميصًا.", cheers: 8 }],
      },
    ],
  },
  {
    by: "youssef",
    ago: 2.6 * DAY,
    words:
      "أضفت إلى لعبة «باقٍ واحد» سائق ميكروباص يقول إنه باقٍ واحد وأمامه خمسة.\n\nأحتاج عشرة يجربون النسخة الأولى ويقولون رأيهم بصراحة. #ألعاب",
    cheers: { laugh: 16, like: 2 },
    remarks: [{ by: "lina", after: 30, words: "أعيش هذه اللعبة كل صباح", cheers: 11 }],
  },
  {
    by: "hala",
    ago: 3.2 * DAY,
    words:
      "أطرح السؤال نفسه كل عام في أول محاضرة: إذا بلغت دقة النموذج ٩٩٪، فما الذي قد يكون خطأً؟\n\nإجابة هذا العام جاءت من طالب في الصف الأخير: «أن الواحد في المئة بشر».\n\nهذا ما أتمنى أن تتخرجوا وهو معكم.",
    cheers: { love: 21, idea: 9 },
    remarks: [
      { by: "dina", after: 25, words: "كتبتها على السبورة وتركتها.", cheers: 9 },
      { by: "mariam", after: 70, words: "صاحب الصف الأخير هو عمر، ومنذ ذلك اليوم وهو يجلس في المقدمة", cheers: 12 },
    ],
  },
  {
    by: "mina",
    ago: 3.9 * DAY,
    words: "الإشارة بعد المرشِّح. ساعتان من العمل حتى يهدأ هذا الخط.\n\nلا تقولوا لي إن الكهرباء ليست فنًا.",
    pictures: ["scope"],
    cheers: { love: 5, bravo: 6 },
  },
  {
    by: "lina",
    ago: 4.3 * DAY,
    kind: "question",
    words: "أين يقع المدرج ٤ تحديدًا؟ منذ أسبوعين وأنا أدخل من الباب الخطأ، وأجلس أول ربع ساعة في مقرر ليس مقرري.",
    cheers: { laugh: 9, love: 3 },
    remarks: [
      {
        by: "adam",
        after: 8,
        answer: true,
        words: "الدور الثاني، السلّم المجاور للكافتيريا لا الذي أمامها. لا تنزعجي، فقد استغرقت شهرًا.",
        cheers: 10,
      },
    ],
  },
  {
    by: "nada",
    ago: 5.1 * DAY,
    words:
      "أخذنا عينات مياه من خمسة مواضع في الحرم. جميعها سليمة، والكافتيريا أقلها أملاحًا.\n\nالأرقام كاملة في مجموعة محطة الطقس، ومن أراد إعادة القياس بنفسه فأهلًا به.",
    pictures: ["lab"],
    cheers: { idea: 8, like: 4 },
  },
  {
    by: "mariam",
    ago: 6.2 * DAY,
    audience: "program",
    words: "ملخص تنقية البيانات في ست صفحات، مراجعةً على شرح م. دينا. من يجد خطأً فله قهوة. #امتحانات",
    pictures: ["notebook"],
    cheers: { idea: 9, love: 5 },
    remarks: [
      {
        by: "nour",
        after: 45,
        words: "صفحة ٣: هذا الوسيط لا المتوسط. قهوتي بسكرتين.",
        cheers: 7,
        replies: [{ by: "mariam", after: 52, words: "صُححت. القهوة لك.", cheers: 3 }],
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
    words: "حفل نهاية الفصل الدراسي: نحتاج عازف إيقاع، ومغنيًا لا ينزعج حين نطلب الإعادة.",
    pictures: ["guitar"],
    cheers: { love: 6, laugh: 2 },
  },
  {
    by: "omar",
    ago: 9.1 * DAY,
    room: "tuesday",
    words: "٤-٣، والهدف الأخير كان تسللًا، ولن يقنعني أحد بغير ذلك.",
    pictures: ["pitch"],
    cheers: { laugh: 8, like: 2 },
    remarks: [{ by: "basem", after: 20, words: "راجعت اللقطة. ليس تسللًا. وأنا من سجّله.", cheers: 7 }],
  },
  {
    by: "yasmine",
    ago: 11 * DAY,
    words: "Four hours of driving, one flat tyre, and then this. #رحلات",
    pictures: ["stars", "dunes"],
    cheers: { love: 18, bravo: 2 },
    remarks: [{ by: "ali", after: 15, words: "كان للإطار رأي آخر في الرحلة", cheers: 6 }],
  },
  {
    by: "hana",
    ago: 13 * DAY,
    words: "أعددت جدولًا يحسب لك الدرجة التي تحتاجها في النهائي كي تنجح. النتيجة لا تَسُر دائمًا، لكنك على الأقل تعرفها مبكرًا.",
    cheers: { idea: 11, sad: 3, laugh: 4 },
  },
  {
    by: "salma",
    ago: 15 * DAY,
    words:
      "أبلغنا عن ثغرة في موقع خدمة يستخدمه كثيرون، بإذن أصحابه، فأغلقوها في يومين وأرسلوا شكرهم. هذا الشعور أفضل من أي تمرين. #أمن_سيبراني",
    cheers: { bravo: 17, love: 2 },
  },
  {
    by: "seif",
    ago: 17 * DAY,
    words: "النسخة الرابعة من الكرسي. جُلس عليه مئتي مرة، وشكرني ظهري.",
    pictures: ["workshop"],
    cheers: { bravo: 7, love: 3 },
  },
  {
    by: "adam",
    ago: 19 * DAY,
    words: "دخلت قطة المعامل سكشن البرمجة وجلست على لوحة المفاتيح، فعمل الكود. #مدير_الحرم",
    pictures: ["cat"],
    cheers: { laugh: 19, love: 9 },
  },

  {
    by: "mariam",
    ago: 12.5 * HOUR,
    words:
      "خطة أسبوعي الامتحانات: ست ساعات مذاكرة، وساعة مشي، ولا هاتف بعد العاشرة. نراجع ما تحقق منها هنا يوم الجمعة. #امتحانات",
    pictures: ["journal"],
    cheers: { love: 11, idea: 6 },
    remarks: [
      { by: "omar", after: 20, words: "أوافق على ساعة المشي", cheers: 9 },
      { by: "yasmine", after: 42, words: "Writing it down is already half the plan.", cheers: 4 },
    ],
  },
  {
    by: "rawan",
    ago: 17 * HOUR,
    words: "Rain over Alexandria University this morning. Same exams as us, better sea. Good luck to everyone there. #رحلات",
    pictures: ["alexuni"],
    cheers: { love: 14, like: 5 },
    remarks: [{ by: "ahmed", after: 35, words: "ليت مصنعنا يطل على شيء كهذا", cheers: 6 }],
  },
  {
    by: "farida",
    ago: 1.3 * DAY,
    words: "Two hours looking for the bug. It was one bracket. It is always one bracket. #برمجة",
    pictures: ["code"],
    cheers: { laugh: 13, sad: 2, like: 3 },
    remarks: [{ by: "adam", after: 9, words: "هذا يطمئنني أكثر مما ينبغي", cheers: 8 }],
  },
  {
    by: "jana",
    ago: 1.8 * DAY,
    words: "سقف مقياس النيل في الروضة. جلست أرسمه ساعتين ولم أُنهِ مثلثًا واحدًا. #تصوير #رحلات",
    pictures: ["dome"],
    cheers: { love: 17, bravo: 3 },
    remarks: [{ by: "hala", after: 50, words: "هكذا يبدأ من سيُنهيه يومًا", cheers: 7 }],
  },
  {
    by: "samy",
    ago: 2.3 * DAY,
    words: "رشّح قرّاء المكتبة هذه الكتب للراحة بين المراجعات. على الطاولة المجاورة للنافذة، ويُعاد كل كتاب إلى مكانه. #امتحانات",
    pictures: ["stack"],
    cheers: { love: 9, idea: 4 },
  },
  {
    by: "yasmine",
    ago: 3.6 * DAY,
    words: "Qaitbay, where the lighthouse of Alexandria once stood. #تصوير",
    pictures: ["tower", "alex"],
    cheers: { love: 15, like: 3 },
  },
  {
    by: "youssef",
    ago: 4.8 * DAY,
    words: "تعود بطولة الشطرنج الخميس القادم. المقاعد ستة عشر، والمبتدئون أولًا. #بطولة_الشطرنج",

    cheers: { like: 8, bravo: 2 },
    remarks: [{ by: "ziad", after: 25, words: "سألعب، ولن أواجه معيدًا في الدور الأول هذه المرة", cheers: 7 }],
  },
  {
    by: "hana",
    ago: 5.6 * DAY,
    words: "أول مرة أضع رأسي تحت الماء في مرسى علم. لا يعرض Excel هذه الألوان. #رحلات",
    pictures: ["reef"],
    cheers: { love: 16, laugh: 5 },
  },
  { by: "mazen", ago: 6.6 * DAY, words: "القاهرة بعد آخر محاضرة في الأسبوع. #تصوير", pictures: ["night"], cheers: { love: 12 } },
  {
    by: "ali",
    ago: 7.7 * DAY,
    words: "ترام الإسكندرية، الأقدم في إفريقيا. طلبت أن أجرب القيادة، فابتسم السائق وأغلق الباب. #رحلات",
    pictures: ["tram"],
    cheers: { laugh: 10, love: 4 },
  },
  {
    by: "nada",
    ago: 9.6 * DAY,
    words: "بحيرة البرلس قبل السابعة صباحًا. جئنا لقياس الملوحة، وعدنا بصور أكثر من الأرقام. #رحلات",
    pictures: ["burullus"],
    cheers: { love: 8, idea: 3 },
  },
  {
    by: "lina",
    ago: 10.4 * DAY,
    words: "تعرفت إليها قبل أن أتعرف إلى المدرج ٤. #مدير_الحرم",
    pictures: ["kitten"],
    cheers: { love: 18, laugh: 4 },
  },

  // In the rooms.
  {
    by: "dina",
    ago: 5 * HOUR,
    room: "ml",
    kind: "notice",
    words: "نُشرت الورقة الرابعة، والتسليم الأحد الحادية عشرة مساءً. اطرحوا الأسئلة هنا لا في الرسائل، حتى تعمّ الفائدة بالإجابة.",
    cheers: { like: 3 },
  },
  {
    by: "mariam",
    ago: 4 * HOUR,
    room: "ml",
    kind: "question",
    words: "في الخطوة الثالثة على السبورة: لماذا قسمنا على n−1 لا على n؟",
    pictures: ["board"],
    cheers: { like: 2 },
    remarks: [
      {
        by: "dina",
        after: 14,
        answer: true,
        cheers: 5,
        words:
          "لأن المتوسط نفسه محسوب من العينة ذاتها، فيكون أقرب إليها من المتوسط الحقيقي، فتخرج المسافات أصغر مما ينبغي. والقسمة على n−1 تعوّض هذا الفرق.",
      },
    ],
  },
  {
    by: "hala",
    ago: 30 * HOUR,
    room: "ml",
    words: "المناقشة القادمة عن كيفية قراءة ورقة بحثية في ساعة دون أن تتوه. أحضروا ورقة لم تفهموها.",
    cheers: { idea: 4, love: 1 },
  },
  {
    by: "mina",
    ago: 12 * HOUR,
    room: "robots",
    words: "عادت الطابعة إلى العمل. وأول ما طبعناه: قطعة غيار للطابعة. #نادي_الروبوتات",
    pictures: ["printer"],
    cheers: { laugh: 6, bravo: 3 },
    remarks: [{ by: "seif", after: 10, words: "أصبحت تداوي نفسها إذن", cheers: 4 }],
  },
  {
    by: "ali",
    ago: 2.4 * DAY,
    room: "robots",
    words: "قطعنا قاعدة الذراع. شكرًا لعم حسن في الورشة على سعة صدره. #نادي_الروبوتات",
    pictures: ["sparks"],
    cheers: { bravo: 5 },
  },
  {
    by: "nour",
    ago: 6.5 * DAY,
    room: "robots",
    words: "نحتاج من يجيد الكتابة بالعربية ليوثّق ما نعمله. لا يصح أن يبقى كل هذا في أذهاننا وحدها.",
    cheers: { like: 4 },
    remarks: [
      {
        by: "lina",
        after: 35,
        words: "هل لي أن أجرب؟ ما زلت لا أعرف شيئًا في الكهرباء",
        replies: [{ by: "mina", after: 40, words: "هذا أفضل مؤهل. ستطرحين الأسئلة الصحيحة.", cheers: 6 }],
      },
    ],
  },
  {
    by: "basem",
    ago: 10 * HOUR,
    room: "netsec",
    kind: "notice",
    words: "مسابقة الـ CTF مفتوحة لكل البرامج لا للأمن وحده. تبدأ الأسئلة من «ما هو الـ terminal».",
    cheers: { like: 4 },
  },
  {
    by: "ziad",
    ago: 3 * DAY,
    room: "netsec",
    words: "رتبنا الراك. كان قبلها فوضى من الأسلاك، وصار الآن فوضى مرتبة.",
    pictures: ["network"],
    cheers: { laugh: 5 },
  },
  {
    by: "nada",
    ago: 20 * HOUR,
    room: "weather",
    words: "أعلى سرعة رياح منذ تركيبها: أمس الساعة الثالثة. والحساس ما زال في مكانه، وهذا خبر سار.",
    pictures: ["weather"],
    cheers: { bravo: 3 },
  },
  {
    by: "menna",
    ago: 1.2 * HOUR,
    room: "affairs",
    kind: "notice",
    words:
      "مواعيد مكتب شؤون الطلبة خلال أسبوعي الامتحانات: يوميًا من التاسعة إلى الخامسة، والخميس حتى الواحدة فقط. ويلزم لبدل فاقد الكارنيه صورة شخصية واحدة.",
    cheers: { like: 7 },
    remarks: [
      {
        by: "lina",
        after: 15,
        words: "هل الصورة بخلفية بيضاء أم بأي خلفية؟",
        replies: [{ by: "menna", after: 19, words: "بيضاء، ودون نظارة شمسية. فقد حدث ذلك من قبل.", cheers: 8 }],
      },
    ],
  },
  {
    by: "samy",
    ago: 1.9 * DAY,
    room: "library",
    kind: "notice",
    words: "تفتح المكتبة حتى العاشرة مساءً إلى آخر يوم في الامتحانات. يتوفر الشاي، ويُلتزم الصمت.",
    pictures: ["library"],
    cheers: { love: 8 },
  },
  {
    by: "noha",
    ago: 3.5 * DAY,
    room: "alumni",
    kind: "notice",
    words: "تحدد موعد يوم التوظيف. جهّزوا مشروعًا واحدًا تحسنون عرضه في دقيقتين. ونراجع السيرة الذاتية مع من يرغب كل أربعاء.",
    cheers: { idea: 6 },
  },
  {
    by: "yasmine",
    ago: 4.6 * DAY,
    room: "photo",
    words: "تحدي الأسبوع: صورة بمصدر ضوء واحد فقط. #تصوير",
    pictures: ["lantern"],
    cheers: { love: 4 },
  },
  {
    by: "omar",
    ago: 8.5 * HOUR,
    room: "class28",
    words: "هل نراجع معًا قبل الميدتيرم؟",
    poll: {
      choices: [
        ["السبت في المكتبة", 2],
        ["الجمعة عبر الإنترنت", 1],
      ],
      days: 3,
    },
    cheers: { like: 2 },
  },
  {
    by: "jana",
    ago: 7.4 * DAY,
    room: "motion",
    words: "استغرقت مِشية القطة ٣٢ رسمة. واستغرقتها القطة الحقيقية ثانيتين.",
    pictures: ["sketch"],
    cheers: { love: 3 },
  },

  {
    by: "nour",
    ago: 11.6 * DAY,
    words: "الصورة رقم ٣١٢ في مجموعة بيانات الأكل المصري. أُكلت بعد التقاطها مباشرةً. #نادي_الروبوتات",
    pictures: ["koshary"],
    cheers: { love: 9, laugh: 8 },
  },
  { by: "nour", ago: 12.6 * DAY, words: "سيوة، آخر ضوء في اليوم الثاني. #رحلات", pictures: ["sunset"], cheers: { love: 15 } },
  {
    by: "nour",
    ago: 20.5 * DAY,
    words: "أول لحام أفتخر به. لا تقتربوا من الصورة كثيرًا.",
    pictures: ["solder"],
    cheers: { bravo: 7, laugh: 5 },
  },
  {
    by: "nour",
    ago: 27 * DAY,
    words: "ثماني ساعات من التدريب، وما زال النموذج يرى الملوخية سبانخ.",
    pictures: ["laptop"],
    cheers: { laugh: 12, sad: 2 },
  },
  { by: "nour", ago: 32 * DAY, words: "شاي المعمل، الساعة الحادية عشرة مساءً.", pictures: ["tea"], cheers: { love: 6 } },
  {
    by: "nour",
    ago: 36 * DAY,
    words: "الأسبوع الأول من السنة الثالثة. الصورة دليل على أن المكتب كان مرتبًا يومًا.",
    pictures: ["desk"],
    cheers: { like: 6, laugh: 4 },
  },
  { by: "nour", ago: 47 * DAY, words: "الطاولة رقم ٩، كالعادة.", pictures: ["library"], cheers: { love: 8 } },
  { by: "nour", ago: 58 * DAY, words: "وصلنا قبل الشمس بعشر دقائق. #رحلات", pictures: ["sinai"], cheers: { love: 16, bravo: 3 } },

  // Older, so that the weeks behind are not empty.
  {
    by: "omar",
    ago: 23 * DAY,
    words: "أعادت الكافتيريا الطعمية إلى قائمتها. هذا هو الخبر.",
    cheers: { love: 12, laugh: 4 },
    remarks: [
      { by: "ali", after: 5, words: "أنا في الطابور" },
      { by: "mazen", after: 9, words: "احجز لي" },
    ],
  },
  {
    by: "ahmed",
    ago: 26 * DAY,
    words: "زرت الحرم اليوم بعد غياب. ما زالت طاولتنا في المكتبة تحمل الخدش نفسه.",
    cheers: { love: 9 },
    remarks: [{ by: "samy", after: 30, words: "لن نغيرها.", cheers: 7 }],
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
    words: "ولّد اللوح الذي على سطح المعامل اليوم ما يكفي لتشغيل شاشات معمل ٢ كاملة لمدة ساعة.",
    cheers: { bravo: 6 },
    remarks: [{ by: "mina", after: 14, words: "وشاحن هاتفي" }],
  },
  { by: "ziad", ago: 38 * DAY, words: "أول مرة أجد flag دون النظر إلى الحل. ثلاث ساعات وكوب شاي.", cheers: { bravo: 8 } },
  {
    by: "nada",
    ago: 41 * DAY,
    words: "هل لدى أحدكم كتاب الكيمياء التحليلية يعيرني إياه أسبوعًا؟",
    kind: "question",
    remarks: [{ by: "samy", after: 20, answer: true, words: "على الرف ٥٤٣، نسختان.", cheers: 3 }],
  },
  {
    by: "seif",
    ago: 45 * DAY,
    words: "انكسرت النسخة الثالثة من الكرسي. تعلمت شيئًا عن الخشب، وشيئًا عن الجاذبية.",
    cheers: { laugh: 11 },
  },
  {
    by: "yasmine",
    ago: 49 * DAY,
    words: "New term, same light through the library window at four.",
    cheers: { love: 7 },
    remarks: [{ by: "mariam", after: 12, words: "أراه كل يوم ولم أصوّره قط" }],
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
  cover?: string;
  tint: Tint;
  going: string[];
  interested?: string[];
}

export const EVENTS: EventSeed[] = [
  {
    key: "paper",
    by: "hala",
    room: "ml",
    title: "كيف تقرأ ورقة بحثية في ساعة",
    about:
      "نقرأ ورقة واحدة معًا، من العنوان إلى المراجع، ونتفق على ما نتجاوزه وما نعود إليه.\n\nأحضر ورقة لم تفهمها. وإن اجتمعنا على ورقة واحدة لم نفهمها فبها نبدأ.",
    place: "قاعة المناقشة، المكتبة",
    on: "soon",
    from: 15,
    hours: 1.5,
    cover: "books",
    tint: "purple",
    going: ["mariam", "omar", "yasmine", "dina", "rawan", "farida"],
    interested: ["nour"],
  },
  {
    key: "solder",
    by: "mina",
    room: "robots",
    title: "دائرتك الأولى: ورشة لحام",
    about:
      "تخرج منها بدائرة تضيء في يدك. الأدوات علينا، والجهد آمن عند خمسة فولت.\n\nيُرجى ارتداء ملابس بأكمام طويلة، وربط الشعر الطويل.",
    place: "معمل الإلكترونيات ٢",
    on: 1,
    from: 14,
    hours: 2,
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
      "فرق من اثنين إلى ثلاثة. تبدأ الأسئلة من الصفر وتنتهي عند سؤال لم يحله أحد العام الماضي.\n\nتتوفر البيتزا، وكان ذلك شرط الفريق.",
    place: "معمل الشبكات",
    on: 4,
    from: 12,
    hours: 4,
    cover: "network",
    tint: "teal",
    going: ["ziad", "salma", "mazen", "farida", "adam", "hana", "omar", "lina", "youssef"],
    interested: ["mina"],
  },
  {
    key: "match",
    by: "omar",
    room: "tuesday",
    title: "الحاسبات ضد الكهرباء",
    about: "الخاسر يدعو الفائز إلى العصير. النتيجة التاريخية: ٦-٥ لصالحنا.",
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
    title: "ليلة رصد وتصوير في الصحراء",
    about:
      "نصف ساعة من الحرم وتختفي الأضواء. تلسكوب واحد، وثلاثة حوامل كاميرا، وشاي على الفحم.\n\nتتحرك الحافلة السادسة والنصف من البوابة ٢، وتعيد الجميع حتى مدينة نصر.",
    place: "البوابة ٢، ثم الصحراء",
    on: 9,
    from: 18.5,
    hours: 5,
    cover: "stars",
    tint: "purple",
    going: ["nour", "jana", "youssef", "habiba", "mazen", "nada", "hana", "mariam", "omar", "salma", "lina"],
  },
  {
    key: "jobs",
    by: "noha",
    room: "alumni",
    title: "يوم التوظيف ٢٠٢٧",
    about:
      "شركات من العاشر من رمضان والقاهرة، ودفعة ٢٠٢٦ تتحدث عن أول ستة أشهر في العمل.\n\nمراجعة السيرة الذاتية من التاسعة إلى الحادية عشرة دون موعد مسبق.",
    place: "القاعة الكبيرة",
    on: 24,
    from: 10,
    hours: 6,
    cover: "caps",
    tint: "purple",
    going: ["ahmed", "rawan", "habiba", "ziad", "salma", "jana", "menna"],
  },
  {
    key: "siwa",
    by: "yasmine",
    room: "photo",
    title: "رحلة سيوة",
    about: "ثلاثة أيام بين الملح والنخيل والنجوم.",
    place: "سيوة",
    on: -13,
    from: 6,
    hours: 60,
    cover: "dunes",
    tint: "coral",
    going: ["ali", "nour", "habiba", "mazen", "jana", "omar"],
  },
  {
    key: "show",
    by: "jana",
    room: "motion",
    title: "عرض أفلام معمل التحريك",
    about: "خمسة أفلام، أطولها دقيقتان.",
    place: "مدرج ٤",
    on: -20,
    from: 16,
    hours: 1.5,
    cover: "sketch",
    tint: "coral",
    going: ["yasmine", "youssef", "seif", "nour", "lina", "hala", "mariam", "hana", "adam"],
  },
];

export interface StorySeed {
  key?: string;
  by: string;
  /** Hours ago. Those older than a day are over, and stay only in a highlight. */
  ago: number;
  picture?: string;
  words?: string;
  tint?: StoryTint;
  audience?: "everyone" | "followers" | "close";
  /** How many of those who may see it have, and how many of them liked it. */
  seen?: number;
  loved?: number;
}
export const STORIES: StorySeed[] = [
  { by: "nour", ago: 1.4, picture: "robot", words: "المحاولة رقم ٤٧", audience: "everyone", seen: 14, loved: 6 },
  { by: "nour", ago: 0.6, words: "من يذاكر الإشارات الليلة؟ أنا في المكتبة حتى العاشرة", tint: "purple", seen: 9, loved: 2 },
  { by: "yasmine", ago: 5, picture: "felucca", words: "Golden hour, no filter", audience: "everyone", seen: 11, loved: 7 },
  { by: "yasmine", ago: 4.6, picture: "lantern", seen: 10, loved: 4 },
  { by: "yasmine", ago: 2.2, words: "Photo walk, Friday at four. Who is in?", tint: "coral", seen: 8, loved: 3 },
  { by: "farida", ago: 2.8, picture: "code", words: "One bracket", audience: "everyone", seen: 9, loved: 4 },
  {
    by: "yasmine",
    ago: 4.2,
    picture: "azhar",
    words: "Cairo, a minute before the call to prayer",
    audience: "everyone",
    seen: 10,
    loved: 8,
  },
  { by: "ali", ago: 10.2, picture: "tram", audience: "everyone", seen: 6, loved: 2 },
  { by: "omar", ago: 3.1, picture: "pitch", words: "الثلاثاء موعدنا", seen: 8, loved: 2 },
  { by: "mina", ago: 6.5, picture: "scope", words: "أخيرًا إشارة نظيفة", audience: "everyone", seen: 9, loved: 3 },
  { by: "hala", ago: 8, picture: "books", words: "قراءة هذا الأسبوع", audience: "everyone", seen: 13, loved: 5 },
  { by: "mazen", ago: 9.5, picture: "guitar", words: "بروفة الليلة", audience: "everyone", seen: 6, loved: 3 },
  { by: "jana", ago: 11, picture: "sketch", words: "الإطار رقم ٣٢", audience: "everyone", seen: 7, loved: 5 },
  { by: "habiba", ago: 12, picture: "solar", audience: "everyone", seen: 5, loved: 1 },
  { by: "mariam", ago: 1.1, words: "قهوة ثالثة، وصفحة واحدة", tint: "sand", audience: "close", seen: 3, loved: 2 },
  {
    by: "menna",
    ago: 7,
    words: "مكتب شؤون الطلبة مفتوح اليوم حتى الخامسة",
    tint: "teal",
    audience: "everyone",
    seen: 15,
    loved: 1,
  },
  { by: "nada", ago: 13, picture: "weather", words: "أعلى سرعة رياح منذ تركيبها", audience: "everyone", seen: 4, loved: 2 },
  // Over long ago, and kept in the highlights below.
  { key: "arm-1", by: "nour", ago: 30 * 24, picture: "solder", words: "البداية", audience: "everyone" },
  { key: "arm-2", by: "nour", ago: 19 * 24, picture: "sparks", words: "القاعدة", audience: "everyone" },
  { key: "arm-3", by: "nour", ago: 9 * 24, picture: "printer", words: "القابض الجديد", audience: "everyone" },
  { key: "siwa-1", by: "nour", ago: 13 * 24, picture: "dunes", words: "سيوة", audience: "everyone" },
  { key: "siwa-2", by: "nour", ago: 12 * 24, picture: "stars", audience: "everyone" },
  { key: "study-1", by: "nour", ago: 22 * 24, picture: "library", words: "الطاولة رقم ٩", audience: "everyone" },
  { key: "study-2", by: "nour", ago: 21 * 24, picture: "notebook", audience: "everyone" },
  { key: "light-1", by: "yasmine", ago: 40 * 24, picture: "street", audience: "everyone" },
  { key: "light-2", by: "yasmine", ago: 25 * 24, picture: "lantern", audience: "everyone" },
  { key: "sea-1", by: "yasmine", ago: 60 * 24, picture: "alex", words: "الإسكندرية", audience: "everyone" },
];

export const HIGHLIGHTS: { by: string; title: string; stories: string[] }[] = [
  { by: "nour", title: "الذراع", stories: ["arm-1", "arm-2", "arm-3"] },
  { by: "nour", title: "سيوة", stories: ["siwa-1", "siwa-2"] },
  { by: "nour", title: "مذاكرة", stories: ["study-1", "study-2"] },
  { by: "yasmine", title: "ضوء", stories: ["light-1", "light-2"] },
  { by: "yasmine", title: "بحر", stories: ["sea-1"] },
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
    words: "الثانية صباحًا. لم يرغب أحد في النوم.",
    loves: 17,
    event: "siwa",
  },
  { by: "nour", class_of: 2028, on: 12, picture: "dunes", words: "وصلت السيارة قبلنا", loves: 9, event: "siwa" },
  { by: "omar", class_of: 2028, on: 9, picture: "pitch", words: "آخر ضوء قبل المباراة", loves: 6 },
  { by: "adam", class_of: 2029, on: 19, picture: "cat", words: "مدير الحرم في جولة تفتيش", loves: 21 },
  { by: "mina", class_of: 2028, on: 52, picture: "solder", words: "أول ورشة نقدّمها لغيرنا", loves: 8 },
  { by: "nour", class_of: 2028, on: 365, picture: "laptop", words: "الحادية عشرة مساءً، وتسليم المشروع غدًا", loves: 12 },
  { by: "omar", class_of: 2028, on: "2025-05-20", picture: "tea", words: "شاي ما بعد آخر امتحان", loves: 10 },
  { by: "yasmine", class_of: 2028, on: "2025-03-09", picture: "lantern", words: "أول رمضان لنا في الجامعة", loves: 19 },
  { by: "mariam", class_of: 2028, on: "2024-10-06", picture: "hall", words: "المدرج قبل أول محاضرة في حياتنا", loves: 23 },
  { by: "habiba", class_of: 2027, on: "2026-11-24", picture: "benban", words: "بنبان", loves: 11 },
  { by: "jana", class_of: 2027, on: "2026-04-14", picture: "sketch", words: "طاولة معمل التحريك كما تركناها", loves: 7 },
  { by: "nada", class_of: 2029, on: "2026-10-18", picture: "koshary", words: "أول غداء للدفعة", loves: 14 },
  { by: "hana", class_of: 2029, on: "2025-10-12", picture: "desk", words: "الأسبوع الأول. كل شيء ما زال نظيفًا.", loves: 5 },
  { by: "ahmed", class_of: 2026, on: "2026-07-02", picture: "caps", words: "الدفعة الأولى. نحن.", loves: 48 },
  { by: "ahmed", class_of: 2026, on: "2026-06-25", picture: "sunset", words: "آخر غروب في آخر رحلة", loves: 27 },
  { by: "rawan", class_of: 2026, on: "2025-08-29", picture: "alex", words: "إسكندرية بعد التدريب", loves: 16 },
  { by: "rawan", class_of: 2026, on: "2023-11-17", picture: "sinai", words: "الثالثة صباحًا، ٧٥٠ درجة، وروان تشكو", loves: 22 },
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
      ["omar", 1500, "هل يعمل الذراع أم ما زال يكسر؟"],
      ["nour", 1490, "يكسر بثقة أكبر"],
      ["omar", 1488, "تقدم"],
      ["nour", 34, "لقد عمل! انظر إلى المنشور"],
      ["omar", 12, "رأيته. تهانينا، أحسنت"],
      ["omar", 11, "غدًا السابعة والربع مع علي؟"],
    ],
  },
  {
    title: "رفاق المكتبة",
    people: ["nour", "mariam", "yasmine", "omar"],
    read: { nour: 55, omar: 20 },
    lines: [
      ["mariam", 210, "الطاولة رقم ٩ محجوزة لنا من الرابعة"],
      ["yasmine", 200, "Bringing snacks. Quiet snacks."],
      ["omar", 60, "ما المقصود بالطعام الهادئ؟"],
      ["yasmine", 52, "Dates"],
      ["mariam", 50, "مناسب"],
      ["mariam", 24, "هل فهم أحد السؤال الأخير في الورقة؟"],
    ],
  },
  {
    people: ["nour", "hala"],
    lines: [
      ["nour", 2900, "مساء الخير يا دكتورة، هل يمكنني أن أجعل الذراع مشروعي في المقرر؟"],
      [
        "hala",
        2840,
        "مساء النور يا نور. نعم بالتأكيد، لكنني أريد سؤالًا لا استعراضًا: ما الذي لا تعرفينه الآن وستعرفينه في النهاية؟",
      ],
      ["nour", 2800, "هل يخطئ أكثر في الأطعمة المتشابهة أم في الإضاءة الضعيفة؟"],
      ["hala", 2790, "سؤال ممتاز. ابدئي."],
    ],
  },
  {
    people: ["lina", "nour"],
    strangers: ["nour"],
    read: { nour: 9999 },
    lines: [["lina", 95, "مساء الخير، أنا لينا من السنة الأولى. هل يمكنني حضور اجتماع الروبوتات دون معرفة سابقة؟"]],
  },
  {
    people: ["hala", "dina"],
    read: { hala: 200 },
    lines: [
      ["dina", 400, "الورقة الرابعة جاهزة، هل تراجعينها؟"],
      ["hala", 380, "جيد. خففي السؤال الأخير قليلًا."],
      ["dina", 180, "خففته، ونُشرت الورقة."],
    ],
  },
  {
    people: ["ahmed", "noha"],
    lines: [
      ["noha", 2900, "أهلًا يا أحمد. نحتاجك عشر دقائق في يوم التوظيف."],
      ["ahmed", 2880, "على الرحب والسعة. عمّ أتحدث؟"],
      ["noha", 2870, "عن أول خطأ ارتكبته في العمل."],
      ["ahmed", 2860, "لن تكفي عشر دقائق"],
    ],
  },
  { people: ["menna", "noha"], read: { menna: 300 }, lines: [["noha", 280, "هناك بلاغات جديدة على المكتب، هل تراجعينها معي؟"]] },
];

/** Who thanked whom, and for what. */
export const THANKS: { by: string; to: string; words: string; skill?: string; ago: number }[] = [
  { by: "hala", to: "nour", words: "شرحت الـ gradient descent لزملائها أفضل مما شرحته أنا.", skill: "شرح", ago: 12 },
  { by: "sherif", to: "mina", words: "أول طالب يقيس قبل أن يلحم.", skill: "إلكترونيات", ago: 20 },
  { by: "dina", to: "mariam", words: "بياناتها نظيفة، وأسئلتها أدق.", skill: "تنقية البيانات", ago: 9 },
  { by: "samy", to: "farida", words: "رتبت رف البرمجة دون أن يطلب منها أحد.", ago: 33 },
  { by: "sherif", to: "nour", words: "طرحت سؤالًا أوقف السكشن ربع ساعة، وكانت على حق.", ago: 41 },
  { by: "basem", to: "salma", words: "تكتب تقرير الثغرة كأنها تروي قصة.", skill: "كتابة تقارير", ago: 14 },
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
    title: "ذراع يقدّم الطعام",
    about: "ذراع آلي بكاميرا واحدة يميز بين سبعة أطباق مصرية ويمسك الطبق من موضعه الصحيح. تخطئ هذه النسخة في البصارة.",
    year: 2026,
    picture: "robot",
    mates: ["mina", "seif"],
    link: "https://example.com/arm",
  },
  {
    by: "nour",
    title: "من في الصف؟",
    about: "يحصي المنتظرين في طابور الكافتيريا دون أن يحفظ وجه أحد، ويخبرك بالوقت المناسب للنزول.",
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
    about: "قطة في أول يوم جامعي. دقيقتان ونصف مرسومتان يدويًا.",
    year: 2026,
    picture: "sketch",
    mates: ["yasmine"],
  },
  {
    by: "youssef",
    title: "باقٍ واحد",
    about: "لعبة عن أصعب قرار في اليوم: أتركب أم تنتظر ما بعده؟",
    year: 2026,
    mates: ["jana"],
  },
  {
    by: "ahmed",
    title: "التحكم في خط تعبئة",
    about: "مشروع السنة الرابعة مع مصنع في العاشر من رمضان. وما زال الخط يعمل به.",
    year: 2026,
    mates: [],
  },
  {
    by: "seif",
    title: "كرسي المكتبة",
    about: "كرسي خشبي يُفك في حقيبة، مصمم لثلاث ساعات من المذاكرة.",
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
    words: "حلول واجبات جاهزة لكل المقررات، والتسليم في اليوم نفسه. الأسعار في الرسائل الخاصة.",
  },
  unkind: "لماذا ما زال طالب الكهرباء ذو الصوت المرتفع يأتي إلى المكتبة؟",
};
