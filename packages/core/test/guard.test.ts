import { beforeAll, expect, test } from "vitest";
import type { Person, Post } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

/** What each person may decide about who reaches them, and what stops one person from wearing down
 * another. Each rule is tried through the page and, where it matters, straight at the database. */
let w: World;
let mona: Someone, omar: Someone, ziad: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
});

test("a private account is followed by asking, and is shut to everyone else", async () => {
  const nada = await w.person("Nada");
  await nada.patch("/me", { private: true });
  const p: Post = await nada.post("/posts", { words: "صور الرحلة #رحلة" });
  const page: Person = await omar.get(`/people/${nada.id}`);
  expect(page).toMatchObject({ private: true, open: false, asked: false, posts: 0, highlights: [] });
  expect((await omar.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect((await omar.get("/search?q=الرحلة")).posts).toEqual([]);
  expect((await omar.get("/tags/رحلة")).items).toEqual([]);

  expect(await omar.put(`/people/${nada.id}/follow`)).toEqual({ following: false, asked: true });
  await expect(
    omar.sql((sql) => sql`insert into follows (follower, followed) values (${omar.id}, ${nada.id})`),
  ).rejects.toMatchObject({ code: "42501" });
  expect((await nada.get("/notices")).items[0]).toMatchObject({ kind: "follow-ask", actor: { name: "Omar" } });
  expect((await nada.get("/counts")).asks).toBe(1);
  expect((await nada.get("/me/follow-asks")).map((c: { name: string }) => c.name)).toEqual(["Omar"]);
  // Nobody answers for her.
  expect((await omar.try("PUT", `/me/follow-asks/${omar.id}`, { yes: true })).status).toBe(404);
  await nada.put(`/me/follow-asks/${omar.id}`, { yes: true });
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "follow-yes", actor: { name: "Nada" } });
  expect((await omar.get(`/posts/${p.id}`)).words).toContain("الرحلة");

  await ziad.put(`/people/${nada.id}/follow`);
  await nada.put(`/me/follow-asks/${ziad.id}`, { yes: false });
  expect((await ziad.get("/notices")).items).toEqual([]);
  expect((await ziad.try("GET", `/posts/${p.id}`)).status).toBe(404);
  // A follower is shown out, and the door is shut again.
  await nada.del(`/me/followers/${omar.id}`);
  expect((await omar.try("GET", `/posts/${p.id}`)).status).toBe(404);
  // Opening the account lets in those who were waiting.
  await ziad.put(`/people/${nada.id}/follow`);
  await nada.patch("/me", { private: false });
  expect((await ziad.get(`/people/${nada.id}`)).i_follow).toBe(true);
});

test("comments are for whom the writer allows, and the writer clears them away", async () => {
  const lina = await w.person("Lina");
  const p: Post = await lina.post("/posts", { words: "رأيكم في التصميم؟" });
  const r = await omar.post(`/posts/${p.id}/remarks`, { words: "جميل" });
  expect((await ziad.try("DELETE", `/remarks/${r.id}`)).status).toBe(404);
  await lina.del(`/remarks/${r.id}`);
  expect(await lina.get(`/posts/${p.id}/remarks`)).toEqual([]);

  await lina.patch("/me", { may_remark: "followed" });
  expect((await omar.get(`/posts/${p.id}`)).closed).toBe(true);
  expect((await omar.try("POST", `/posts/${p.id}/remarks`, { words: "ممتاز" })).status).toBe(403);
  await lina.put(`/people/${omar.id}/follow`);
  await omar.post(`/posts/${p.id}/remarks`, { words: "ممتاز" });

  await lina.patch(`/posts/${p.id}`, { closed: true });
  expect((await omar.try("POST", `/posts/${p.id}/remarks`, { words: "وأيضًا" })).status).toBe(403);
  await lina.post(`/posts/${p.id}/remarks`, { words: "شكرًا لكم" });
});

test("the words a person does not want are refused under their posts, and nowhere else", async () => {
  const rana = await w.person("Rana");
  await rana.patch("/me", { unwelcome: ["كرش", "نظارة"] });
  const p: Post = await rana.post("/posts", { words: "أول يوم في المعمل" });
  for (const words of ["حلوة النظارة", "النّظــارة دي", "والكرش كمان"]) {
    expect((await omar.try("POST", `/posts/${p.id}/remarks`, { words })).body.error, words).toBe("not-welcome-there");
  }
  const fine = await omar.post(`/posts/${p.id}/remarks`, { words: "بالتوفيق" });
  expect((await omar.try("PATCH", `/remarks/${fine.id}`, { words: "حلوة النظارة" })).body.error).toBe("not-welcome-there");
  await omar.post("/posts", { words: "نظارة واقية متاحة في المعمل" });
  // The list is hers: nobody learns what is on it.
  await expect(omar.sql((sql) => sql`select unwelcome from people`)).rejects.toMatchObject({ code: "42501" });
  expect(JSON.stringify(await omar.get(`/people/${rana.id}`))).not.toContain("كرش");
});

test("one person cannot heap comments on another who does not answer", async () => {
  const [hana, sami] = [await w.person("Hana"), await w.person("Sami")];
  const a: Post = await hana.post("/posts", { words: "منشور أول" });
  const b: Post = await hana.post("/posts", { words: "منشور ثان" });
  for (let i = 0; i < 6; i++) await sami.post(`/posts/${i % 2 ? a.id : b.id}/remarks`, { words: `تعليق رقم ${i}` });
  expect((await sami.try("POST", `/posts/${a.id}/remarks`, { words: "ردي" })).body.error).toBe("let-them-be");
  // When she answers, it is a conversation.
  await hana.post(`/posts/${a.id}/remarks`, { words: "شكرًا" });
  await sami.post(`/posts/${a.id}/remarks`, { words: "العفو" });
});

test("the same words a third time within the hour are refused, wherever they are put", async () => {
  const seller = await w.person("Seller");
  const words = "حلول جاهزة لكل المقررات، تواصل معي";
  await seller.post("/posts", { words });
  await seller.post("/posts", { words: `${words}  ` });
  expect((await seller.try("POST", "/posts", { words })).body.error).toBe("said-already");
  const p: Post = await mona.post("/posts", { words: "سؤال عن المقرر" });
  expect((await seller.try("POST", `/posts/${p.id}/remarks`, { words })).body.error).toBe("said-already");
  const chat = await seller.post("/chats", { people: [mona.id] });
  expect((await seller.try("POST", `/chats/${chat.id}/messages`, { words })).body.error).toBe("said-already");
});

test("whoever is muted is out of the feed, sends no notices, and does not know", async () => {
  const [aya, loud] = [await w.person("Aya"), await w.person("Loud")];
  await aya.put(`/people/${loud.id}/follow`);
  await loud.post("/posts", { words: "منشور أول" });
  expect((await aya.get("/feed")).items).toHaveLength(1);
  await aya.put(`/people/${loud.id}/mute`);
  expect((await aya.get("/feed")).items).toEqual([]);
  const p: Post = await aya.post("/posts", { words: "مساء الخير" });
  await loud.post(`/posts/${p.id}/remarks`, { words: "مساء النور" });
  expect((await aya.get("/notices")).items).toEqual([]);
  expect(await loud.sql((sql) => sql`select * from mutes`)).toEqual([]);
  expect((await loud.get(`/people/${aya.id}`)).muted).toBe(false);
  // It hides nothing that one goes to look for.
  expect((await aya.get(`/people/${loud.id}/posts`)).items).toHaveLength(1);
});

test("a mention reaches only those who let it, and a crowd is not called at once", async () => {
  const quiet = await w.person("Quiet");
  await quiet.patch("/me", { may_mention: "nobody" });
  await omar.post("/posts", { words: `أهلًا @[Quiet](${quiet.id})` });
  expect((await quiet.get("/notices")).items).toEqual([]);
  const crowd = await Promise.all(Array.from({ length: 9 }, (_, i) => w.person(`Crowd ${i}`)));
  const words = crowd.map((c) => `@[x](${c.id})`).join(" ");
  expect((await omar.try("POST", "/posts", { words })).body.error).toBe("many-mentions");
});
