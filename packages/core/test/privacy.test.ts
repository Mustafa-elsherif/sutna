import { beforeAll, expect, test } from "vitest";
import type { Post } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

/** The university's sign-in gives Sutna an address and a subject id. Neither is anybody's business
 * but their own: these tests read everything one person can reach about another and look for them. */
let w: World;
let mona: Someone, omar: Someone, hala: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona", { email: "mona.said@sut.edu.eg" });
  omar = await w.person("Omar", { email: "omar.fathy@sut.edu.eg" });
  hala = await w.person("Hala", { email: "hala.kamal@sut.edu.eg", role: "professor", class_of: null, program: null });
});

test("nothing anybody can read carries another person's address or sign-in id", async () => {
  const p: Post = await mona.post("/posts", { words: "ملخص المحاضرة الثالثة مرفوع على المجموعة." });
  await mona.patch("/me", { headline: "طالبة هندسة", about: "مهتمة بالروبوتات" });
  await omar.put(`/people/${mona.id}/follow`);
  await omar.post(`/posts/${p.id}/remarks`, { words: "شكرًا على الملخص." });
  const chat = await omar.post("/chats", { people: [mona.id] });
  await omar.post(`/chats/${chat.id}/messages`, { words: "مساء الخير" });

  const doors = [
    "/feed?view=all",
    `/people/${mona.id}`,
    `/people/${mona.id}/posts`,
    `/posts/${p.id}`,
    `/posts/${p.id}/remarks`,
    "/people/suggested",
    "/search?q=ملخص",
    "/chats",
    `/chats/${chat.id}`,
    `/chats/${chat.id}/messages`,
    "/notices",
    "/rooms",
    "/events",
  ];
  for (const door of doors) {
    const answer = await omar.try("GET", door);
    const written = JSON.stringify(answer.body ?? {});
    expect([door, written.includes("@sut.edu.eg")]).toEqual([door, false]);
    expect([door, /"subject"/.test(written)]).toEqual([door, false]);
  }
});

test("a person sees their own address and nobody else's, and may take their data out", async () => {
  expect((await mona.get("/me")).email).toBe("mona.said@sut.edu.eg");
  expect(JSON.stringify(await omar.get("/me"))).not.toContain("mona.said");
  const mine = await mona.get("/me/everything");
  expect(JSON.stringify(mine)).toContain("mona.said@sut.edu.eg");
  expect(JSON.stringify(mine)).not.toContain("omar.fathy");
});

test("not even a moderator is given anybody's address", async () => {
  await w.owner(async (sql) => sql`update people set moderator = true where id = ${hala.id}`);
  await w.owner(async (sql) => sql`update people set state = 'suspended' where id = ${omar.id}`);
  for (const door of ["/desk", "/desk/people", "/desk/people?only=restricted", "/desk/book"]) {
    expect([door, JSON.stringify(await hala.get(door)).includes("@sut.edu.eg")]).toEqual([door, false]);
    expect((await mona.try("GET", door)).status).toBe(403);
  }
});
