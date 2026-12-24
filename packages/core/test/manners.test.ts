import { expect, test } from "vitest";
import { look, polite } from "../src/manners.ts";

const why = (written: string, how = {}) => look(written, how).breach ?? "fine";

test("ordinary university writing passes, in both languages", () => {
  for (const written of [
    "المحاضرة اتأجلت لبكرة الساعة ١٠ في مدرج ٣.",
    "هل يوجد أحد لديه ملخص مادة الإشارات؟ أحتاجه قبل الامتحان.",
    "The robotics club meets on Tuesday at five. Everyone is welcome.",
    "I passed the signals exam! Thanks to everyone who helped 🎉",
    "نتيجة البحث: الخوارزمية أسرع بنسبة ٤٠٪ من السابقة.",
    "Dr. Hala's office hours moved to Wednesday.",
  ]) {
    expect([written, why(written)]).toEqual([written, "fine"]);
  }
});

test("a word that merely contains another word is not an insult", () => {
  // Scunthorpe and its Arabic cousins: حسن carries حس, and classic is not a slur.
  for (const written of ["Scunthorpe", "classic assignment", "حسن قابلني", "مكسب كبير", "النص واضح", "analysis", "Cockburn"]) {
    expect([written, why(written)]).toEqual([written, "fine"]);
  }
});

test("an insult is refused however it is spelled", () => {
  for (const written of [
    "انت غبي",
    "يا غــبــي",
    "انت غبيييي",
    "يا حمار",
    "واطي",
    "you are stupid",
    "stupid!!",
    "st.u.p.i.d",
    "stup1d",
    "اخرس",
  ]) {
    expect([written, why(written)]).toEqual([written, "insult"]);
  }
});

test("Latin letters standing in for Arabic ones are read back", () => {
  expect(why("يا 7مار")).toBe("insult");
  expect(why("يا خ.و.ل")).toBe("insult");
});

test("a word with و or ال in front of it is the same word", () => {
  expect(why("الغبي ده")).toBe("insult");
  expect(why("وغبي كمان")).toBe("insult");
  expect(why("يا غبيك")).toBe("insult");
});

test("sexual words and slurs are each refused with their own reason", () => {
  expect(why("محتوى اباحي")).toBe("sexual");
  expect(why("porn link here")).toBe("sexual");
  expect(why("يا كافر")).toBe("slur");
  expect(why("retarded group")).toBe("slur");
});

test("rude pictures count as rude words", () => {
  expect(why("🖕")).toBe("emoji");
  expect(why("مبروك 🎉🎉")).toBe("fine");
});

test("a wall of faces is refused, and a long post may carry more than a name", () => {
  const many = "🎉".repeat(9);
  expect(why(many)).toBe("emoji");
  expect(why(many, { long: true })).toBe("fine");
  expect(why("🎉".repeat(20), { long: true })).toBe("emoji");
});

test("shouting is refused", () => {
  expect(why("WHY IS NOBODY ANSWERING ME")).toBe("shouting");
  expect(why("ليه محدش بيرد؟؟؟؟؟؟؟")).toBe("shouting");
  expect(why("WHY?")).toBe("fine");
});

test("a phone number, a national number or an email stays out of public writing", () => {
  expect(why("كلمني على 01012345678")).toBe("contact");
  expect(why("رقمي ٠١٠١٢٣٤٥٦٧٨")).toBe("contact");
  expect(why("ID 29801011234567")).toBe("contact");
  expect(why("write to me at nour@sut.edu.eg")).toBe("contact");
  // In a message between two people, a number is theirs to give.
  expect(why("call me on 01012345678", { contact: true })).toBe("fine");
  // A room number or a price is not a phone number.
  expect(why("مدرج 301، الساعة 10:30، التكلفة 150 جنيه")).toBe("fine");
});

test("the word that was found is given back, and nothing is changed", () => {
  const verdict = look("انت غبي يا راجل");
  expect(verdict.ok).toBe(false);
  expect(verdict.found).toBe("غبي");
  expect(polite("انت غبي يا راجل")).toBe(false);
  expect(polite("")).toBe(true);
});
