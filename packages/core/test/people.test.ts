import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { Part } from "../src/index.ts";
import type { Card, Person } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, hala: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("منى عبد الرحمن");
  omar = await w.person("Omar Elsherif");
  hala = await w.person("هالة منصور", { role: "professor", class_of: null, program: null });
});

const names = (cards: Card[]) => cards.map((c) => c.name);

test("a name is found in either script, and however it is spelled", async () => {
  for (const q of ["مني", "Mona", "mona abdelrahman", "عبدالرحمن"]) {
    expect(names((await omar.get(`/search?q=${encodeURIComponent(q)}`)).people), q).toEqual(["منى عبد الرحمن"]);
  }
  for (const q of ["عمر الشريف", "omar", "el sherif", "الشريف"]) {
    expect(names((await mona.get(`/search?q=${encodeURIComponent(q)}`)).people), q).toEqual(["Omar Elsherif"]);
  }
  expect(names((await mona.get("/search?q=%25")).people)).toEqual([]);
});

test("of 272 pairs of Egyptian names, Arabic and Latin, at least 270 sound the same", async () => {
  const pairs = readFileSync(new URL("names.txt", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .flatMap((line) => {
      const [arabic, latin] = line.split("\t") as [string, string];
      return latin.split(" ").map((l) => [arabic, l]);
    });
  const missed = await w.owner(
    (sql) => sql`select a, l from unnest(${pairs.map((p) => p[0])}::text[], ${pairs.map((p) => p[1])}::text[]) t(a, l)
                 where replace(app.sound(a), '|', '') <> replace(app.sound(l), '|', '')`,
  );
  expect(pairs).toHaveLength(272);
  expect(missed.length).toBeLessThanOrEqual(2);
});

test("a profile is changed by its owner alone, and the address is told to nobody", async () => {
  await mona.patch("/me", { headline: "بحب الروبوتات", skills: ["Python", "لحام"], links: ["https://github.com/mona"] });
  const seen: Person = await omar.get(`/people/${mona.id}`);
  expect(seen).toMatchObject({ headline: "بحب الروبوتات", skills: ["Python", "لحام"], follows_me: false });
  expect(JSON.stringify(seen)).not.toContain("@sut.edu.eg");
  await expect(omar.sql((sql) => sql`select email from people`)).rejects.toMatchObject({ code: "42501" });
  await omar.sql((sql) => sql`update people set headline = 'x' where id = ${mona.id}`);
  expect((await omar.get(`/people/${mona.id}`)).headline).toBe("بحب الروبوتات");
  for (const change of ["role = 'professor'", "admin = true", "state = 'active'", "email = 'a@b'", "listed_as = 'Dr. Mona'"]) {
    await expect(
      mona.sql((sql) => sql`update people set ${new Part([change], [])}`),
      change,
    ).rejects.toMatchObject({ code: "42501" });
  }
  expect((await mona.try("PATCH", "/me", { links: ["javascript:alert(1)"] })).status).toBe(400);
});

test("a class is changed once, and then not again for a while", async () => {
  const sara = await w.person("Sara", { class_of: 2028 });
  await sara.patch("/me", { place: { school: null, program: "cyber", class_of: 2027 } });
  expect(await sara.get("/me")).toMatchObject({ school: "engineering", program: "cyber", class_of: 2027 });
  const again = await sara.try("PATCH", "/me", { place: { school: null, program: "cyber", class_of: 2026 } });
  expect([again.status, again.body.error]).toEqual([409, "too-soon"]);
  expect((await sara.get("/me")).role).toBe("student");
});

test("a student whose class has finished is a graduate", async () => {
  const old = await w.person("Old", { class_of: 2025 });
  expect((await old.get("/me")).role).toBe("graduate");
});

test("a block hides both from each other, everywhere, and ends following", async () => {
  const [a, b] = [await w.person("Aida"), await w.person("Basem")];
  await a.put(`/people/${b.id}/follow`);
  await b.put(`/people/${a.id}/follow`);
  const p = await b.post("/posts", { words: "أنا هنا" });
  expect((await b.get("/notices")).items).toMatchObject([{ kind: "follow", actor: { name: "Aida" } }]);
  await a.put(`/people/${b.id}/block`);
  for (const [one, other] of [
    [a, b],
    [b, a],
  ] as const) {
    expect((await one.try("GET", `/people/${other.id}`)).status).toBe(404);
    expect(names((await one.get(`/search?q=${other.name}`)).people)).toEqual([]);
    expect((await one.try("PUT", `/people/${other.id}/follow`)).status).toBe(403);
    expect((await one.try("POST", "/chats", { people: [other.id] })).status).toBe(403);
  }
  expect((await a.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect((await b.get("/notices")).items).toEqual([]);
  // Only the one who blocked can see that there is a block.
  expect(await a.get("/me/blocks")).toEqual([{ id: b.id, name: "Basem" }]);
  expect(await b.get("/me/blocks")).toEqual([]);
  expect(await b.sql((sql) => sql`select * from blocks`)).toEqual([]);
  await a.del(`/people/${b.id}/block`);
  expect(await a.get(`/people/${b.id}`)).toMatchObject({ name: "Basem", i_follow: false });
});

test("only those who teach and work here thank by name, and the student may take it down", async () => {
  await hala.post(`/people/${mona.id}/thanks`, { words: "شرحت الدرس لزمايلها أحسن مني", skill: "شرح" });
  expect((await omar.get(`/people/${mona.id}`)).thanks).toMatchObject([{ giver: { name: "هالة منصور" }, skill: "شرح" }]);
  expect((await omar.try("POST", `/people/${mona.id}/thanks`, { words: "جدعة" })).status).toBe(403);
  const { thanks } = await mona.get(`/people/${mona.id}`);
  expect((await omar.try("DELETE", `/thanks/${thanks[0].id}`)).status).toBe(404);
  await mona.del(`/thanks/${thanks[0].id}`);
  expect((await omar.get(`/people/${mona.id}`)).thanks).toEqual([]);
});

test("a project is shown with those who made it, and its picture is one's own", async () => {
  const picture = await mona.picture();
  await mona.post("/projects", {
    title: "ذراع آلي",
    year: 2026,
    link: "https://example.com/arm",
    picture: picture.id,
    mates: [omar.id],
  });
  expect((await omar.get(`/people/${mona.id}`)).projects).toMatchObject([
    { title: "ذراع آلي", mates: [{ name: "Omar Elsherif" }], picture: { id: picture.id } },
  ]);
  expect((await omar.try("POST", "/projects", { title: "سرقة", year: 2026, picture: picture.id })).status).toBe(403);
});

test("one takes out everything about oneself, and leaves nothing behind but the words others received", async () => {
  const nada = await w.person("Nada");
  const kept = await nada.picture();
  await nada.patch("/me", { photo: kept.id });
  const said = await nada.post("/posts", { words: "كلام" });
  const asked = await nada.post("/posts", { kind: "question", hidden: true, words: "سؤال سري" });
  const chat = await nada.post("/chats", { people: [omar.id] });
  await nada.post(`/chats/${chat.id}/messages`, { words: "سلام" });
  const all = await nada.get("/me/everything");
  expect(all.posts.map((p: { words: string }) => p.words)).toEqual(["كلام", "سؤال سري"]);
  expect(all.person.email).toContain("@");
  expect(JSON.stringify(all.sessions)).not.toContain("token_hash");
  expect(w.files.has(kept.id)).toBe(true);
  expect((await nada.try("DELETE", "/me", { sure: "yes" })).status).toBe(400);
  await nada.del("/me", { sure: "امسح حسابي" });
  expect((await nada.try("GET", "/me")).status).toBe(401);
  for (const p of [said, asked]) expect((await omar.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect(w.files.has(kept.id)).toBe(false);
  expect((await omar.get(`/chats/${chat.id}/messages`)).items).toMatchObject([{ words: "سلام", author: null }]);
});
