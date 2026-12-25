import { beforeAll, expect, test } from "vitest";
import { daily } from "../src/index.ts";
import type { Moment } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, ziad: Someone, hala: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad", { class_of: 2027 });
  hala = await w.person("Hala", { role: "professor", class_of: null });
});

test("a class writes its own book, and every class may read it", async () => {
  const photo = await mona.picture();
  const m: Moment = await mona.post("/moments", { class_of: 2028, picture: photo.id, words: "أول يوم", taken_on: "2024-09-28" });
  expect((await ziad.get("/moments?class_of=2028")).items).toMatchObject([
    { words: "أول يوم", adder: { name: "Mona" }, mine: false },
  ]);
  const theirs = await ziad.picture();
  expect((await ziad.try("POST", "/moments", { class_of: 2028, picture: theirs.id, taken_on: "2024-09-28" })).status).toBe(403);
  const hers = await hala.picture();
  await hala.post("/moments", { class_of: 2028, picture: hers.id, words: "دفعتي", taken_on: "2025-02-10" });
  expect((await mona.get("/moments?class_of=2028")).items.map((x: Moment) => x.words)).toEqual(["دفعتي", "أول يوم"]);
  await omar.put(`/moments/${m.id}/love`);
  await omar.put(`/moments/${m.id}/love`);
  expect((await omar.get("/moments?class_of=2028")).items[1]).toMatchObject({ loves: 1, loved: true });
  expect((await mona.get("/notices")).items).toMatchObject([{ kind: "moment-love", actor: { name: "Omar" } }]);
  expect(await omar.get("/classes")).toMatchObject([{ class_of: 2028, moments: 2, pictures: [photo.id, hers.id] }]);
});

test("the book turns its pages without losing one, even when many were taken in a day", async () => {
  for (let i = 0; i < 45; i++) {
    w.wait(60_000);
    const p = await ziad.picture();
    await ziad.post("/moments", {
      class_of: 2027,
      picture: p.id,
      words: String(i),
      taken_on: i < 30 ? "2025-05-01" : "2025-05-02",
    });
  }
  const first = await ziad.get("/moments?class_of=2027");
  const [before, after] = first.next.split(" ");
  const second = await ziad.get(`/moments?class_of=2027&before=${before}&after=${after}`);
  expect(new Set([...first.items, ...second.items].map((m: Moment) => m.words)).size).toBe(45);
  expect([first.items.length, second.items.length, second.next]).toEqual([40, 5, null]);
});

test("what happened on this day comes back a year later", async () => {
  const now = await w.owner((sql) => sql<{ d: string }>`select to_char(current_date - interval '1 year', 'YYYY-MM-DD') as d`);
  const p = await mona.picture();
  await mona.post("/moments", { class_of: 2028, picture: p.id, words: "من سنة", taken_on: now[0]?.d });
  expect((await omar.get("/day")).before).toMatchObject([{ words: "من سنة" }]);
});

test("what nothing shows any more is deleted, picture and file", async () => {
  const [used, lost] = [await mona.picture(), await mona.picture()];
  await mona.patch("/me", { photo: used.id });
  expect((await daily(w.host)).pictures).toBe(0);
  // Two days pass for both.
  const older = (id: string) => `00${id.slice(2)}`;
  await w.owner(async (sql) => {
    await sql`update people set photo = null where id = ${mona.id}`;
    for (const { id } of [used, lost]) await sql`update pictures set id = ${older(id)} where id = ${id}`;
    await sql`update people set photo = ${older(used.id)} where id = ${mona.id}`;
  });
  w.files.set(older(lost.id), w.files.get(lost.id) as never);
  expect((await daily(w.host)).pictures).toBe(1);
  expect(w.files.has(older(lost.id))).toBe(false);
});
