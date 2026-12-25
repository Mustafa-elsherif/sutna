import { beforeAll, expect, test } from "vitest";
import type { Post } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

/** The rules in manners.ts are checked at every door people write through, not only in posts. These
 * tests go through the real routes, so a field that is left unchecked shows up here. */
let w: World;
let mona: Someone, omar: Someone, hala: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  hala = await w.person("Hala", { role: "professor", class_of: null, program: null });
});

const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const refused = async (one: Someone, way: "POST" | "PUT" | "PATCH", door: string, sent: unknown, why: string) => {
  const answer = await one.try(way, door, sent);
  expect([answer.status, (answer.body as { error?: string }).error]).toEqual([400, why]);
};

test("a post with an insult is refused, and the clean one goes up", async () => {
  await refused(mona, "POST", "/posts", { words: "الدكتور ده حمار والله" }, "manners-insult");
  await refused(mona, "POST", "/posts", { words: "محاضرة النهارده كانت زفت يا غبي" }, "manners-insult");
  const good: Post = await mona.post("/posts", { words: "محاضرة اليوم كانت مرهقة لكنها مفيدة." });
  expect(good.words).toContain("مرهقة");
});

test("spelling a word around the check does not get it through", async () => {
  const [mona, omar] = [await w.person("Nour"), await w.person("Tarek")];
  await refused(mona, "POST", "/posts", { words: "يا حـ__مـار" }, "manners-insult");
  await refused(mona, "POST", "/posts", { words: "ya 7omaar enta" }, "manners-insult");
  await refused(omar, "POST", "/posts", { words: "s t u p i d" }, "manners-insult");
});

test("a slur and sexual words are each refused with their own reason", async () => {
  const omar = await w.person("Fady");
  await refused(omar, "POST", "/posts", { words: "يا كافر" }, "manners-slur");
  await refused(omar, "POST", "/posts", { words: "send me n*des" }, "manners-sexual");
});

test("a phone number or a university id is not published in the open", async () => {
  const mona = await w.person("Rana");
  await refused(mona, "POST", "/posts", { words: "كلموني على 01012345678" }, "manners-contact");
  await refused(mona, "POST", "/posts", { words: "my email is mona@sutech.edu.eg" }, "manners-contact");
  const chat = await mona.post("/chats", { people: [omar.id] });
  const sent = await mona.post(`/chats/${chat.id}/messages`, { words: "رقمي 01012345678 لو احتجت حاجة" });
  expect(sent.words).toContain("01012345678");
});

test("shouting and a wall of faces are refused", async () => {
  const [one, two, three] = [await w.person("Kareem"), await w.person("Laila"), await w.person("Yassin")];
  await refused(one, "POST", "/posts", { words: "ANSWER ME RIGHT NOW PLEASE" }, "manners-shouting");
  await refused(two, "POST", "/posts", { words: "طيب ليه؟؟؟؟؟؟؟؟" }, "manners-shouting");
  await refused(three, "POST", "/posts", { words: "تمام 🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥" }, "manners-emoji");
});

test("every other door people write through is checked too", async () => {
  const [mona, omar] = [await w.person("Dina"), await w.person("Basel")];
  await refused(mona, "PATCH", "/me", { name: "Mona", headline: "you are stupid", about: "", skills: [] }, "manners-insult");
  await refused(mona, "POST", "/rooms", { name: "يا حمير", kind: "club" }, "manners-insult");
  await refused(
    hala,
    "POST",
    "/events",
    { title: "ندوة", about: "idiots welcome", place: "المدرج", starts_at: at(24), ends_at: at(26) },
    "manners-insult",
  );
  const p: Post = await mona.post("/posts", { words: "من فضلكم، محتاج ملخص المحاضرة الثالثة." });
  await refused(omar, "POST", `/posts/${p.id}/remarks`, { words: "انت غبي" }, "manners-insult");
});

test("somebody who keeps going is asked to stop for a while, and nothing of theirs is touched", async () => {
  const sami = await w.person("Sami");
  const mine: Post = await sami.post("/posts", { words: "ورشة الروبوت يوم الخميس الساعة الواحدة." });
  await refused(sami, "POST", "/posts", { words: "يا غبي" }, "manners-insult");
  await refused(sami, "POST", "/posts", { words: "يا غبي" }, "manners-insult");
  const third = await sami.try("POST", "/posts", { words: "يا غبي" });
  expect([third.status, (third.body as { error?: string }).error]).toEqual([429, "paused"]);
  const polite = await sami.try("POST", "/posts", { words: "أي حد عنده ملخص المحاضرة؟" });
  expect([polite.status, (polite.body as { error?: string }).error]).toEqual([429, "paused"]);
  expect((await sami.get(`/posts/${mine.id}`)).words).toContain("الروبوت");
  expect((await sami.get("/feed?view=all")).items.length).toBeGreaterThan(0);
  w.wait(16 * 60_000);
  expect((await sami.post("/posts", { words: "شكرًا لمن أرسل الملخص." })).words).toContain("شكرًا");
});

test("that something was refused is counted for the moderators, and what it said is kept nowhere", async () => {
  const judge = await w.person("Judge", { role: "staff", moderator: true });
  const rami = await w.person("Rami");
  await refused(rami, "POST", "/posts", { words: "يا حمار يا متخلف" }, "manners-insult");
  const [found] = await judge.get("/desk/people?q=rami");
  expect(found).toMatchObject({ card: { name: "Rami" }, identity: { refused: 1 } });
  expect((await judge.get("/desk/people?only=refused")).map((m: { card: { name: string } }) => m.card.name)).toContain("Rami");
  const kept = await w.owner((sql) => sql`select * from refusals where person = ${rami.id}`);
  expect(JSON.stringify(kept)).not.toContain("حمار");
  expect(JSON.stringify(w.log)).not.toContain("متخلف");
});
