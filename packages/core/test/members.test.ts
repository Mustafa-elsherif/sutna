import { beforeAll, expect, test } from "vitest";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let judge: Someone, other: Someone, dean: Someone, sami: Someone, mona: Someone;
beforeAll(async () => {
  w = await world();
  judge = await w.person("Judge", { role: "staff", moderator: true });
  other = await w.person("Other", { role: "staff", moderator: true });
  dean = await w.person("Dean", { role: "staff", admin: true });
  sami = await w.person("Sami");
  mona = await w.person("Mona", { role: "professor", class_of: null, program: null });
});

test("a moderator stops somebody's writing for some days, and it is written down", async () => {
  await judge.put(`/desk/people/${sami.id}`, { restrict: { days: 7, why: "إساءة متكررة في التعليقات" } });
  const no = await sami.try("POST", "/posts", { words: "منشور جديد" });
  expect([no.status, no.body.error]).toEqual([403, "restricted"]);
  expect(no.body.wait).toBeGreaterThan(6 * 86_400);
  const chat = await sami.try("POST", "/chats", { people: [mona.id] });
  expect(chat.status).toBe(403);
  // The database refuses it as well, whatever stands in front of it.
  await expect(sami.sql((sql) => sql`insert into posts (author, words) values (${sami.id}, 'x')`)).rejects.toMatchObject({
    code: "42501",
  });
  // They still read, and may take their data and go.
  expect((await sami.try("GET", "/feed?view=all")).status).toBe(200);
  expect((await sami.try("GET", "/me/everything")).status).toBe(200);
  const { lines } = await judge.get("/desk/book");
  expect(lines[0]).toMatchObject({ action: "restricted person", words: "إساءة متكررة في التعليقات", actor: { name: "Judge" } });
  expect(await judge.get("/desk/people?only=restricted")).toMatchObject([{ card: { name: "Sami" }, state: "active" }]);

  await judge.put(`/desk/people/${sami.id}`, { restrict: { days: 0, why: "اعتذر وتعهد" } });
  expect((await sami.try("POST", "/posts", { words: "شكرًا لكم" })).status).toBe(200);
});

test("an account is suspended with a reason, and let back with one", async () => {
  expect((await judge.try("PUT", `/desk/people/${sami.id}`, { suspend: "" })).status).toBe(400);
  await judge.put(`/desk/people/${sami.id}`, { suspend: "انتحال شخصية زميل" });
  expect((await sami.try("GET", "/feed")).status).toBe(401);
  await judge.put(`/desk/people/${sami.id}`, { back: "ثبت أنه خطأ" });
  expect((await judge.get("/desk/people?q=sam"))[0]).toMatchObject({ state: "active" });
});

test("moderators have no hold over each other, over the administration or over themselves", async () => {
  for (const who of [other, dean, judge]) {
    expect((await judge.try("PUT", `/desk/people/${who.id}`, { suspend: "تجربة" })).status).toBe(403);
    expect((await judge.try("PUT", `/desk/people/${who.id}`, { restrict: { days: 1, why: "تجربة" } })).status).toBe(403);
  }
  expect((await mona.try("PUT", `/desk/people/${judge.id}`, { suspend: "تجربة" })).status).toBe(403);
  expect((await judge.try("PUT", `/desk/people/${mona.id}`, { moderator: true })).status).toBe(403);
  expect((await judge.get("/desk/people?only=faculty")).map((m: { card: { name: string } }) => m.card.name)).toEqual(["Mona"]);
});
