import { beforeAll, expect, test } from "vitest";
import { daily } from "../src/index.ts";
import type { Person, Story, Teller } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, ziad: Someone, sara: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
  sara = await w.person("Sara");
  await omar.put(`/people/${mona.id}/follow`);
  await sara.put(`/people/${mona.id}/follow`);
});

const over = (s: Story) => w.owner((sql) => sql`update stories set ends_at = now() - interval '1 minute' where id = ${s.id}`);
const tellers = async (who: Someone) =>
  ((await who.get("/stories")) as Teller[]).map((t) => [t.who.name, t.items.length, t.fresh]);

test("a story reaches those it is for, and is gone after a day", async () => {
  const s: Story = await mona.post("/stories", { words: "المكتبة هادئة الليلة", tint: "teal" });
  expect(Date.parse(s.ends_at) - Date.now()).toBeGreaterThan(23.9 * 3_600_000);
  expect(await tellers(omar)).toEqual([["Mona", 1, true]]);
  expect(await tellers(ziad)).toEqual([]);
  expect(await ziad.get(`/stories/of/${mona.id}`)).toEqual([]);
  expect((await ziad.try("PUT", `/stories/${s.id}/seen`)).status).toBe(404);
  await omar.put(`/stories/${s.id}/seen`);
  expect(await tellers(omar)).toEqual([["Mona", 1, false]]);
  await over(s);
  expect(await tellers(omar)).toEqual([]);
  expect((await omar.try("PUT", `/stories/${s.id}/seen`)).status).toBe(404);
  // Its writer still has it, to keep or to let go.
  expect((await mona.get("/me/stories")).map((x: Story) => x.id)).toEqual([s.id]);
});

test("one for close friends is seen by them alone, and nobody learns who they are", async () => {
  await mona.put(`/people/${omar.id}/close`);
  const s: Story = await mona.post("/stories", { words: "لكم وحدكم", audience: "close" });
  expect((await omar.get("/stories"))[0]).toMatchObject({ who: { name: "Mona" }, close: true });
  expect(await tellers(sara)).toEqual([]);
  expect(await omar.sql((sql) => sql`select * from close_friends`)).toEqual([]);
  expect((await omar.get("/notices")).items).toEqual([]);
  await mona.del(`/people/${omar.id}/close`);
  expect(await tellers(omar)).toEqual([]);
  await mona.del(`/stories/${s.id}`);
});

test("who has seen it is told to its writer and to no one else", async () => {
  const s: Story = await mona.post("/stories", { picture: (await mona.picture()).id });
  await omar.put(`/stories/${s.id}/seen`);
  await sara.put(`/stories/${s.id}/love`, { on: true });
  expect(await mona.get(`/stories/${s.id}/views`)).toMatchObject([
    { name: "Sara", loved: true },
    { name: "Omar", loved: false },
  ]);
  expect((await mona.get("/stories"))[0].items[0]).toMatchObject({ views: 2, loves: 1 });
  expect((await omar.get("/stories"))[0].items[0]).toMatchObject({ views: null, loves: null });
  expect(await omar.get(`/stories/${s.id}/views`)).toEqual([]);
  expect((await mona.get("/notices")).items[0]).toMatchObject({ kind: "story-love", actor: { name: "Sara" } });
});

test("what is kept in a highlight stays after its day, for those it was for", async () => {
  const s: Story = await mona.post("/stories", { words: "يوم المعرض", audience: "everyone" });
  await over(s);
  const h = await mona.post("/highlights", { title: "المعرض", stories: [s.id] });
  const seen: Person = await ziad.get(`/people/${mona.id}`);
  expect(seen.highlights).toMatchObject([{ title: "المعرض" }]);
  expect(await ziad.get(`/highlights/${h.id}`)).toMatchObject({ title: "المعرض", items: [{ words: "يوم المعرض" }] });
  expect((await ziad.try("PUT", `/highlights/${h.id}`, { title: "لي", stories: [s.id] })).status).toBe(404);
  // Nobody puts another's story among their own.
  expect((await ziad.try("POST", "/highlights", { title: "مسروق", stories: [s.id] })).status).toBe(403);
  await w.owner((sql) => sql`update stories set ends_at = now() - interval '40 days'`);
  await daily(w.host);
  expect((await mona.get("/me/stories")).map((x: Story) => x.words)).toEqual(["يوم المعرض"]);
});

test("a story is answered in a message, and goes through the same check", async () => {
  const s: Story = await mona.post("/stories", { words: "من يأتي غدًا؟" });
  const chat = await omar.post("/chats", { people: [mona.id] });
  const m = await omar.post(`/chats/${chat.id}/messages`, { words: "أنا", story: s.id });
  expect(m.story).toMatchObject({ id: s.id, words: "من يأتي غدًا؟" });
  expect((await mona.try("POST", "/stories", { words: "يا حمار" })).body.error).toBe("manners-insult");
  expect((await mona.try("POST", "/stories", {})).body.error).toBe("nothing-written");
  const three = await Promise.all(["A", "B", "C"].map((n) => w.person(`Reporter ${n}`)));
  const open: Story = await mona.post("/stories", { words: "للجميع", audience: "everyone" });
  for (const r of three) await r.post("/reports", { kind: "story", target: open.id, reason: "harassment" });
  expect(((await omar.get("/stories")) as Teller[]).flatMap((t) => t.items.map((i) => i.id))).not.toContain(open.id);
});
