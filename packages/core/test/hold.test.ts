import { beforeAll, expect, test } from "vitest";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let writer: Someone, reader: Someone, judge: Someone;
let three: Someone[];
beforeAll(async () => {
  w = await world();
  writer = await w.person("Writer");
  reader = await w.person("Reader");
  judge = await w.person("Judge", { role: "staff", moderator: true });
  three = [await w.person("One"), await w.person("Two"), await w.person("Three")];
});
const report = (who: Someone, target: string, kind = "post") => who.post("/reports", { kind, target, reason: "spam" });

test("what three people report is out of sight until it is judged, and stays up once it was kept", async () => {
  const p = await writer.post("/posts", { words: "إعلان متكرر" });
  await report(three[0] as Someone, p.id);
  await report(three[0] as Someone, p.id);
  await report(three[1] as Someone, p.id);
  // Two people, however often they press, hide nothing.
  expect((await reader.try("GET", `/posts/${p.id}`)).status).toBe(200);
  await report(three[2] as Someone, p.id);
  expect((await reader.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect((await reader.get("/feed?view=all")).items).toEqual([]);
  expect((await reader.get("/search?q=إعلان")).posts ?? []).toEqual([]);
  expect((await writer.try("GET", `/posts/${p.id}`)).status).toBe(200);
  const { reports } = await judge.get("/desk");
  expect(reports[0]).toMatchObject({ held: true, count: 3 });

  await judge.put(`/desk/reports/${reports[0].id}`, { remove: false, why: "إعلان مسموح به" });
  expect((await reader.try("GET", `/posts/${p.id}`)).status).toBe(200);
  for (const one of three) await report(one, p.id);
  expect((await reader.try("GET", `/posts/${p.id}`)).status).toBe(200);
  expect((await judge.get("/desk")).reports[0]).toMatchObject({ held: false, count: 3 });
});

test("a comment is held in the same way, and nobody lifts it alone", async () => {
  const p = await writer.post("/posts", { words: "منشور عادي" });
  const r = await writer.post(`/posts/${p.id}/remarks`, { words: "تعليق مزعج" });
  for (const one of three) await report(one, r.id, "remark");
  expect((await reader.get(`/posts/${p.id}/remarks`)).length).toBe(0);
  await expect(writer.sql((sql) => sql`update remarks set held_at = null where id = ${r.id}`)).rejects.toMatchObject({
    code: "42501",
  });
});
