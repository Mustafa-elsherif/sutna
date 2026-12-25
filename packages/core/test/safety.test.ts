import { beforeAll, expect, test } from "vitest";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, nour: Someone, adam: Someone, dean: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  nour = await w.person("Nour", { role: "staff", moderator: true });
  adam = await w.person("Adam", { role: "staff", moderator: true });
  dean = await w.person("Dean", { role: "staff", admin: true });
});

test("a report keeps what was said, is judged once for all who made it, and tells the writer", async () => {
  const p = await omar.post("/posts", { words: "كلام جارح" });
  await mona.post("/reports", { kind: "post", target: p.id, reason: "harassment", words: "عن زميلتي" });
  await mona.post("/reports", { kind: "post", target: p.id, reason: "harassment" });
  await adam.post("/reports", { kind: "post", target: p.id, reason: "hate" });
  await omar.patch(`/posts/${p.id}`, { words: "كلام لطيف" });
  expect((await mona.try("GET", "/desk")).status).toBe(403);
  expect(await omar.sql((sql) => sql`select * from reports`)).toEqual([]);
  const { reports } = await nour.get("/desk");
  expect(reports).toMatchObject([
    { kind: "post", copy: "كلام جارح", count: 2, reason: "harassment", words: "عن زميلتي", hidden: false },
  ]);
  await nour.put(`/desk/reports/${reports[0].id}`, { remove: true, why: "إهانة لشخص" });
  expect((await omar.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "removed", words: "كلام جارح", actor: null });
  expect((await nour.get("/desk")).reports).toEqual([]);
  expect((await mona.try("PUT", `/desk/reports/${reports[0].id}`, { remove: false, why: "رأيي أنا" })).status).toBe(403);
});

test("the name behind a question is opened by two moderators and never by one", async () => {
  const q = await omar.post("/posts", { kind: "question", hidden: true, words: "سؤال فيه تهديد" });
  await mona.post("/reports", { kind: "post", target: q.id, reason: "violence" });
  expect((await nour.get("/desk")).reports[0]).toMatchObject({ hidden: true, opening: null });
  expect((await nour.try("PUT", `/desk/openings/${q.id}`)).status).toBe(404);
  expect((await mona.try("POST", "/desk/openings", { item: q.id, why: "فضول مش أكتر" })).status).toBe(403);
  await nour.post("/desk/openings", { item: q.id, why: "تهديد صريح لزميل" });
  expect((await nour.try("PUT", `/desk/openings/${q.id}`)).status).toBe(403);
  expect(await adam.put(`/desk/openings/${q.id}`)).toMatchObject({ card: { name: "Omar" } });
  // Once two have agreed, the one who asked may read it as well, and that too is written down.
  expect(await nour.put(`/desk/openings/${q.id}`)).toMatchObject({ card: { name: "Omar" } });
  const { lines } = await nour.get("/desk/book");
  expect(lines.slice(0, 3).map((l: { action: string; actor: { name: string } }) => [l.action, l.actor.name])).toEqual([
    ["read a hidden name", "Nour"],
    ["agreed to open", "Adam"],
    ["asked to open", "Nour"],
  ]);
});

test("the book shows when a line of it was changed or taken out", async () => {
  const { broken, mark } = await nour.get("/desk/book");
  expect([broken, mark]).toEqual([null, expect.stringMatching(/^[0-9a-f]{16}$/)]);
  // Whoever writes the mark on paper today can tell tomorrow whether all that came before it still stands.
  expect((await nour.get("/desk/book")).mark).toBe(mark);
  await expect(nour.sql((sql) => sql`delete from book`)).rejects.toMatchObject({ code: "42501" });
  await expect(nour.sql((sql) => sql`select app.write_down('x', null, '')`)).rejects.toMatchObject({ code: "42501" });
  // Even someone with the keys to the database cannot do it unseen.
  await w.owner((sql) => sql`update book set words = 'nothing happened' where n = 2`);
  expect((await nour.get("/desk/book")).broken).toBe(2);
  await w.owner((sql) => sql`delete from book where n = 2`);
  expect((await nour.get("/desk/book")).broken).toBe(3);
});

test("a suspended person is out at once, and may be let back", async () => {
  const troll = await w.person("Troll");
  const p = await troll.post("/posts", { words: "سبام سبام" });
  await mona.post("/reports", { kind: "person", target: troll.id, reason: "spam" });
  const report = (await adam.get("/desk")).reports.find((r: { kind: string }) => r.kind === "person");
  await adam.put(`/desk/reports/${report.id}`, { remove: true, why: "إعلانات متكررة" });
  expect((await troll.try("GET", "/me")).status).toBe(401);
  // What a suspended person wrote goes with them, and comes back with them.
  expect((await mona.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect(await adam.get("/desk/people?only=restricted")).toMatchObject([{ card: { name: "Troll" }, state: "suspended" }]);
  await adam.put(`/desk/people/${troll.id}`, { back: "اعتذر" });
  expect((await mona.get(`/posts/${p.id}`)).words).toBe("سبام سبام");
  // A moderator is not suspended by another.
  await mona.post("/reports", { kind: "person", target: nour.id, reason: "other" });
  const other = (await adam.get("/desk")).reports.find((r: { target: string }) => r.target === nour.id);
  expect((await adam.try("PUT", `/desk/reports/${other.id}`, { remove: true, why: "خلاف" })).status).toBe(403);
});

test("only an administrator makes moderators and sets roles, and the administration sees numbers, not names", async () => {
  expect((await nour.try("PUT", `/desk/people/${mona.id}`, { moderator: true })).status).toBe(403);
  await dean.put(`/desk/people/${mona.id}`, { moderator: true, role: "assistant" });
  expect(await mona.get("/me")).toMatchObject({ moderator: true, role: "assistant" });
  const { numbers } = await dean.get("/desk");
  expect(numbers).toMatchObject({ people: 6, week: 6 });
  expect(numbers.weeks).toHaveLength(8);
  await dean.put(`/desk/people/${mona.id}`, { moderator: false });
});

test("nobody does too much of anything", async () => {
  const busy = await w.person("Busy");
  const tries = await Promise.all(
    Array.from({ length: 30 }, () =>
      w.app.request("https://sutna.test/api/me/everything", { headers: { authorization: `Bearer ${busy.key}` } }),
    ),
  );
  expect(tries.filter((t) => t.status === 200)).toHaveLength(5);
  const refused = tries.find((t) => t.status === 429);
  expect(Number(refused?.headers.get("retry-after"))).toBeGreaterThan(0);
});

test("a change is taken only from our own page, or from code that holds a token", async () => {
  const cookie = `__Host-sutna=${mona.key}`;
  const body = JSON.stringify({ words: "من موقع تاني" });
  const send = (headers: Record<string, string>) =>
    w.app.request("https://sutna.test/api/posts", {
      method: "POST",
      body,
      headers: { "content-type": "application/json", ...headers },
    });
  expect((await send({ cookie })).status).toBe(403);
  expect((await send({ cookie, origin: "https://evil.example" })).status).toBe(403);
  expect((await send({ authorization: `Bearer ${mona.key}`, origin: "https://evil.example" })).status).toBe(403);
  expect((await send({ cookie, origin: "https://sutna.test" })).status).toBe(200);
  expect((await send({ cookie: "__Host-sutna=wrong", origin: "https://sutna.test" })).status).toBe(401);
});

test("what makes no sense is refused quietly", async () => {
  const before = w.log.length;
  const answer = await mona.try("POST", "/posts", { words: "x".repeat(6000) });
  expect(answer).toMatchObject({ status: 400, body: { error: "not-understood" } });
  expect((await mona.try("GET", "/nowhere")).status).toBe(404);
  expect((await mona.try("GET", "/posts/not-an-id")).status).toBe(400);
  expect(w.log.length).toBe(before);
});
