import { expect, test } from "vitest";
import { look, polite } from "../src/manners.ts";
import { KIND, RUDE } from "./manners.sentences.ts";

const why = (written: string, how = {}) => look(written, how).breach ?? "fine";

test("every rude sentence is refused, however it is spelled", () => {
  expect(RUDE.filter((s) => polite(s, { long: true }))).toEqual([]);
});

test("ordinary sentences pass, even those that hold a word that is also an insult", () => {
  expect(KIND.filter((s) => !polite(s, { long: true })).map((s) => [s, look(s, { long: true })])).toEqual([]);
});

test("each is refused for its own reason", () => {
  expect(why("يا حمار")).toBe("insult");
  expect(why("محتوى إباحي")).toBe("sexual");
  expect(why("يا كافر")).toBe("slur");
  expect(why("هضربك")).toBe("threat");
  expect(why("I will kill you")).toBe("threat");
  expect(why("🖕")).toBe("emoji");
  expect(why("WHY IS NOBODY ANSWERING ME")).toBe("shouting");
  expect(why("WHY?")).toBe("fine");
});

test("the same word passes when it is not thrown at anybody", () => {
  expect(why("انت كلب")).toBe("insult");
  expect(why("كلب ضائع عند البوابة")).toBe("fine");
  expect(why("you are stupid")).toBe("insult");
  expect(why("this bug is stupid")).toBe("fine");
  expect(why("يا أسود")).toBe("slur");
  expect(why("حقيبة لونها أسود")).toBe("fine");
});

test("a wall of emoji is refused, and a post may carry more of them than a name", () => {
  expect(why("مبروك 🎉🎉")).toBe("fine");
  expect(why("🎉".repeat(9))).toBe("emoji");
  expect(why("🎉".repeat(9), { long: true })).toBe("fine");
  expect(why("🎉".repeat(20), { long: true })).toBe("emoji");
});

test("a phone number, a national number or an address stays out of public writing", () => {
  for (const s of [
    "كلمني على 01012345678",
    "رقمي ٠١٠١٢٣٤٥٦٧٨",
    "010 1234 5678",
    "+201012345678",
    "ID 29801011234567",
    "nour@sut.edu.eg",
  ]) {
    expect([s, why(s)]).toEqual([s, "contact"]);
  }
  // Between two people it is theirs to give.
  expect(why("call me on 01012345678", { contact: true })).toBe("fine");
  expect(why("مدرج 301، الساعة 10:30، التكلفة 150 جنيه")).toBe("fine");
});

test("the word that was found is given back as it was typed", () => {
  expect(look("انت غـبي يا راجل").found).toBe("غبي");
  expect(polite("")).toBe(true);
});

test("a long text is read quickly", () => {
  const long = `${KIND.join(" ")} `.repeat(3).slice(0, 5000);
  const from = performance.now();
  for (let i = 0; i < 20; i++) look(long, { long: true });
  expect((performance.now() - from) / 20).toBeLessThan(40);
});
