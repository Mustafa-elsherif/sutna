import { beforeAll, expect, test } from "vitest";
import type { Post, Remark } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, hala: Someone, ziad: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  hala = await w.person("Hala", { role: "professor", class_of: null, program: null });
  ziad = await w.person("Ziad", { school: "arts", program: "animation", class_of: 2027 });
});

test("a post reaches those it was written to, newest first", async () => {
  const everyone: Post = await mona.post("/posts", { words: "صباح الخير يا جامعة #أول_يوم" });
  const ours: Post = await mona.post("/posts", { words: "شيت المعمل نزل", audience: "class" });
  expect(ours.audience_is).toBe("2028");
  expect(everyone.author?.name).toBe("Mona");
  expect((await omar.get("/feed?view=all")).items.map((p: Post) => p.id)).toEqual([ours.id, everyone.id]);
  expect((await ziad.get("/feed?view=all")).items.map((p: Post) => p.id)).toEqual([everyone.id]);
  expect((await ziad.try("GET", `/posts/${ours.id}`)).status).toBe(404);
  expect((await ziad.try("PUT", `/posts/${ours.id}/cheer`, { kind: "like" })).status).toBe(403);
  expect((await ziad.get("/tags/اول_يوم")).items).toHaveLength(1);
});

test("one's own page holds whom one follows and what is written to one's class, and nothing else", async () => {
  await ziad.post("/posts", { words: "معرض التحريك بكرة" });
  expect((await omar.get("/feed")).items.map((p: Post) => p.author?.name)).toEqual(["Mona"]);
  await omar.put(`/people/${ziad.id}/follow`);
  expect((await omar.get("/feed")).items.map((p: Post) => p.author?.name)).toEqual(["Ziad", "Mona"]);
});

test("reactions are counted once each, change kind, and are taken back", async () => {
  const p: Post = await mona.post("/posts", { words: "سلمت المشروع" });
  await omar.put(`/posts/${p.id}/cheer`, { kind: "bravo" });
  await omar.put(`/posts/${p.id}/cheer`, { kind: "love" });
  await hala.put(`/posts/${p.id}/cheer`, { kind: "bravo" });
  let now: Post = await omar.get(`/posts/${p.id}`);
  expect([now.cheers, now.kinds, now.my_cheer]).toEqual([2, ["bravo", "love"], "love"]);
  await omar.del(`/posts/${p.id}/cheer`);
  now = await omar.get(`/posts/${p.id}`);
  expect([now.cheers, now.kinds, now.my_cheer]).toEqual([1, ["bravo"], null]);
});

test("votes are secret, single, and told only after voting", async () => {
  const p: Post = await mona.post("/posts", { words: "المراجعة امتى؟", poll: { choices: ["السبت", "الأحد"], days: 2 } });
  expect(p.poll).toMatchObject({ told: false, mine: null });
  await omar.post(`/posts/${p.id}/vote`, { place: 1 });
  expect((await omar.get(`/posts/${p.id}`)).poll).toMatchObject({ told: true, mine: 1, choices: [{ votes: 0 }, { votes: 1 }] });
  expect((await hala.get(`/posts/${p.id}`)).poll).toMatchObject({ told: false, choices: [{ votes: 0 }, { votes: 0 }] });
  expect((await omar.try("POST", `/posts/${p.id}/vote`, { place: 0 })).status).toBe(409);
  expect(await hala.sql((sql) => sql`select * from poll_votes`)).toEqual([]);
});

test("only the writer changes or deletes, and nobody writes the counts", async () => {
  const p: Post = await mona.post("/posts", { words: "نسخة أولى" });
  expect((await omar.try("PATCH", `/posts/${p.id}`, { words: "لأ" })).status).toBe(404);
  expect((await omar.try("DELETE", `/posts/${p.id}`)).status).toBe(404);
  expect(await mona.patch(`/posts/${p.id}`, { words: "نسخة تانية" })).toMatchObject({ words: "نسخة تانية", changed: true });
  await expect(mona.sql((sql) => sql`update posts set cheers = 900 where id = ${p.id}`)).rejects.toMatchObject({ code: "42501" });
  await expect(mona.sql((sql) => sql`update posts set author = ${omar.id} where id = ${p.id}`)).rejects.toMatchObject({
    code: "42501",
  });
  await mona.del(`/posts/${p.id}`);
  expect((await mona.try("GET", `/posts/${p.id}`)).status).toBe(404);
});

test("pictures are one's own, and a borrowed one is refused", async () => {
  const mine = await mona.picture();
  const p: Post = await mona.post("/posts", { pictures: [mine.id] });
  expect(p.pictures).toMatchObject([{ id: mine.id, width: 1200 }]);
  expect((await omar.try("POST", "/posts", { pictures: [mine.id] })).status).toBe(403);
  expect((await mona.try("POST", "/posts", { words: "  \u200f " })).status).toBe(400);
  await expect(omar.sql((sql) => sql`select owner from pictures`)).rejects.toMatchObject({ code: "42501" });
});

test("a mention carries the person's real name and is told only to those who can open the post", async () => {
  const p: Post = await mona.post("/posts", {
    words: `شكرا @[دكتور كبير](${omar.id}) و @[حد](00000000-0000-7000-8000-000000000000)`,
  });
  expect(p.words).toBe(`شكرا @[Omar](${omar.id}) و @حد`);
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "mention", post: p.id });
  const before = (await ziad.get("/notices")).items.length;
  await mona.post("/posts", { audience: "class", words: `بص @[Ziad](${ziad.id})` });
  expect((await ziad.get("/notices")).items.length).toBe(before);
});

test("pages follow each other without a gap or a repeat", async () => {
  for (let i = 0; i < 20; i++) {
    w.wait(300_000);
    await hala.post("/posts", { words: `رقم ${i}`, audience: "followers" });
  }
  await omar.put(`/people/${hala.id}/follow`);
  const first = await omar.get(`/people/${hala.id}/posts`);
  const second = await omar.get(`/people/${hala.id}/posts?before=${first.next}`);
  const words = [...first.items, ...second.items].map((p: Post) => p.words);
  expect(words).toEqual(Array.from({ length: 20 }, (_, i) => `رقم ${19 - i}`));
  expect(second.next).toBeNull();
  expect((await ziad.get(`/people/${hala.id}/posts`)).items).toEqual([]);
});

test("everything has a name on it: nothing can be posted or answered without one", async () => {
  const q: Post = await mona.post("/posts", { kind: "question", hidden: true, words: "من يفهم الـ backpropagation؟" });
  expect(q.author.name).toBe("Mona");
  await expect(mona.sql((sql) => sql`insert into posts (words) values ('بلا اسم')`)).rejects.toMatchObject({
    code: expect.stringMatching(/42501|23502/),
  });
  await expect(mona.sql((sql) => sql`insert into posts (author, words) values (${omar.id}, 'باسم غيري')`)).rejects.toMatchObject({
    code: "42501",
  });
  const r: Remark = await omar.post(`/posts/${q.id}/remarks`, { words: "أشرحه لك في المكتبة" });
  expect((await mona.get("/notices")).items[0]).toMatchObject({ kind: "remark", actor: { name: "Omar" } });
  await mona.put(`/posts/${q.id}/answer`, { remark: r.id });
  expect(await omar.get(`/posts/${q.id}`)).toMatchObject({ answer: r.id });
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "answer", actor: { name: "Mona" } });
  expect((await omar.try("PUT", `/posts/${q.id}/answer`, { remark: null })).status).toBe(404);
});

test("three posts at most stand at the top of a profile", async () => {
  const lina = await w.person("Lina");
  const made: Post[] = [];
  for (const words of ["الأول", "الثاني", "الثالث", "الرابع"]) made.push(await lina.post("/posts", { words }));
  for (const p of made.slice(0, 3)) expect(await lina.patch(`/posts/${p.id}`, { pinned: true })).toMatchObject({ pinned: true });
  expect((await lina.try("PATCH", `/posts/${made[3]?.id}`, { pinned: true })).body.error).toBe("three-pins");
  await lina.patch(`/posts/${made[0]?.id}`, { pinned: false });
  await lina.patch(`/posts/${made[3]?.id}`, { pinned: true });
  expect((await omar.get(`/people/${lina.id}/posts?only=pinned`)).items).toHaveLength(3);
});

test("explore shows pictures put before everyone, and nothing of a private account", async () => {
  const [open, shut] = [await w.person("Open"), await w.person("Shut")];
  const show = async (who: Someone, words: string, more = {}) =>
    who.post("/posts", { words, pictures: [(await who.picture()).id], ...more });
  await show(open, "معرض الصور");
  await show(open, "للمتابعين", { audience: "followers" });
  await open.post("/posts", { words: "دون صورة" });
  await show(shut, "صورة خاصة");
  await shut.patch("/me", { private: true });
  const words = (await omar.get("/explore")).map((p: Post) => p.words);
  expect(words).toContain("معرض الصور");
  for (const no of ["للمتابعين", "دون صورة", "صورة خاصة"]) expect(words).not.toContain(no);
});
