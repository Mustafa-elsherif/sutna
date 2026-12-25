/** The university as its own site describes it (sut.edu.eg, December 2026): three schools and what
 * each teaches. A new program is one line here. */

export interface School {
  id: string;
  ar: string;
  en: string;
  /** `short` is what people call it, for the line under a name. */
  programs: { id: string; ar: string; en: string; short: { ar: string; en: string } }[];
}

export const SCHOOLS: School[] = [
  {
    id: "engineering",
    ar: "تكنولوجيا الهندسة",
    en: "Engineering Technology",
    programs: [
      {
        id: "ai-data",
        ar: "الذكاء الاصطناعي وعلوم البيانات",
        en: "AI and Data Science",
        short: { ar: "ذكاء اصطناعي", en: "AI and data" },
      },
      { id: "cs", ar: "علوم الحاسب", en: "Computer Science", short: { ar: "علوم حاسب", en: "CS" } },
      { id: "it", ar: "تكنولوجيا المعلومات", en: "Information Technology", short: { ar: "تكنولوجيا معلومات", en: "IT" } },
      {
        id: "cyber",
        ar: "الشبكات والأمن السيبراني",
        en: "Network and Cyber Security",
        short: { ar: "أمن سيبراني", en: "Cyber security" },
      },
      {
        id: "games",
        ar: "هندسة برمجيات الألعاب",
        en: "Software Engineering, Game Development",
        short: { ar: "ألعاب", en: "Game dev" },
      },
      {
        id: "electrical",
        ar: "الكهرباء والإلكترونيات",
        en: "Electrical and Electronic",
        short: { ar: "كهرباء", en: "Electrical" },
      },
      { id: "energy", ar: "الطاقة", en: "Energy", short: { ar: "طاقة", en: "Energy" } },
      { id: "water", ar: "إدارة المياه الذكية", en: "AI Smart Water Management", short: { ar: "مياه ذكية", en: "Smart water" } },
    ],
  },
  {
    id: "arts",
    ar: "تكنولوجيا الفنون والتصميم",
    en: "Arts and Design Technology",
    programs: [
      {
        id: "animation",
        ar: "التحريك والميديا والتصميم المرئي",
        en: "Animation, Media and Visual Design",
        short: { ar: "تحريك", en: "Animation" },
      },
      { id: "product", ar: "تصميم المنتجات", en: "Product Design", short: { ar: "تصميم منتجات", en: "Product design" } },
    ],
  },
  {
    id: "business",
    ar: "تكنولوجيا الأعمال الذكية",
    en: "Smart Business Technology",
    programs: [
      {
        id: "bis",
        ar: "نظم معلومات الأعمال وذكاؤها",
        en: "Business Information Systems and Intelligence",
        short: { ar: "نظم أعمال", en: "BIS" },
      },
    ],
  },
];

export const schoolOf = (program: string | null) => SCHOOLS.find((s) => s.programs.some((p) => p.id === program))?.id ?? null;
export const isProgram = (id: string) => SCHOOLS.some((s) => s.programs.some((p) => p.id === id));
export const isSchool = (id: string) => SCHOOLS.some((s) => s.id === id);

/** A student's address ends with a number that begins with the year of entry: mona240100000@… came
 * in 2024. Four years later is a first guess at the class, which the student then confirms. */
export function guessClass(email: string): number | null {
  const number = /(\d{2})\d{7}@/.exec(email);
  if (!number) return null;
  const entered = 2000 + Number(number[1]);
  return entered >= 2020 && entered <= 2099 ? entered + 4 : null;
}

/** Where people come from in the morning, for the rides board. Any other place can be typed. */
export const AREAS = [
  { ar: "مدينة نصر", en: "Nasr City" },
  { ar: "مصر الجديدة", en: "Heliopolis" },
  { ar: "التجمع", en: "New Cairo" },
  { ar: "الشروق", en: "El Shorouk" },
  { ar: "العبور", en: "El Obour" },
  { ar: "بدر", en: "Badr City" },
  { ar: "العاشر من رمضان", en: "10th of Ramadan" },
  { ar: "عين شمس", en: "Ain Shams" },
  { ar: "المعادي", en: "Maadi" },
  { ar: "الدقي", en: "Dokki" },
  { ar: "٦ أكتوبر", en: "6th of October" },
  { ar: "شبرا", en: "Shubra" },
  { ar: "بلبيس", en: "Belbeis" },
  { ar: "الزقازيق", en: "Zagazig" },
  { ar: "الإسماعيلية", en: "Ismailia" },
];
