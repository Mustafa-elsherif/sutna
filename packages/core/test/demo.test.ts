import { beforeAll, expect, test } from "vitest";
import { CAST } from "../src/demo/cast.ts";
import { seed } from "../src/demo/index.ts";
import type { Day } from "../src/types.ts";
import { type World, world } from "./world.ts";

let w: World;
const keys = new Map<string, string>();
beforeAll(async () => {
  w = await world({ demo: true });
  await seed(w.db);
  const { body } = await w.ask(null, "GET", "/api/session/cast");
  for (const { id, name } of body as { id: string; name: string }[]) {
    const answer = await w.ask(null, "POST", "/api/session/demo", { person: id });
    expect(answer.status, name).toBe(200);
    keys.set(name, answer.body.token);
  }
}, 60_000);

const PLACES = [
  "/me",
  "/day",
  "/counts",
  "/feed",
  "/tags",
  "/people/suggested",
  "/rooms",
  "/events",
  "/hours",
  "/rides",
  "/classes",
].concat(["/chats", "/letters?class_of=2028", "/moments?class_of=2028", "/notices", "/me/sessions", "/me/everything"]);

test("anyone may come in as any of them, and every place opens", async () => {
  expect(keys.size).toBe(CAST.length);
  for (const [name, key] of keys) {
    for (const place of PLACES) {
      const answer = await w.ask(key, "GET", `/api${place}`);
      expect(answer.status, `${name}: ${place} ${JSON.stringify(answer.body).slice(0, 200)}`).toBe(200);
    }
  }
  // Four hundred and fifty-nine questions, on whatever machine this is.
}, 60_000);

test("Nour finds a day worth opening", async () => {
  const day: Day = (await w.ask(keys.get("نور حسام") ?? "", "GET", "/api/day")).body;
  const feed = (await w.ask(keys.get("نور حسام") ?? "", "GET", "/api/feed")).body;
  expect(day.events.length).toBeGreaterThan(0);
  expect(feed.items.length).toBeGreaterThan(8);
});

test("nobody in it has the address of anyone real", async () => {
  const people = await w.owner((sql) => sql<{ email: string }>`select email from people`);
  expect(people.length).toBeGreaterThan(CAST.length);
  // example.edu belongs to nobody: it is set aside for examples.
  expect(people.filter((p) => !p.email.endsWith("@example.edu"))).toEqual([]);
});

test("a visitor who reads English finds every line of it in English", async () => {
  const other = await world({ demo: true });
  await seed(other.db, "en");
  const lines = await other.owner(
    (sql) => sql<{ words: string }>`
      select words from posts union all select words from remarks union all select words from messages
      union all select name || headline || about || array_to_string(skills, ' ') from people
      union all select name || about from rooms union all select title || about || place from events
      union all select title || about from projects union all select words from pictures union all select words from notices
      union all select words from moments union all select title from letters union all select words from letter_words
      union all select area || spot || words from rides union all select place || words from hours union all select words from turns
      union all select words from book union all select words from reports union all select words from poll_choices union all select words from thanks
      union all select details::text from posts union all select tag from tags`,
  );
  expect(lines.length).toBeGreaterThan(300);
  // Where one lives keeps the name it has in the list of places, which the page tells in both.
  expect(lines.map((l) => l.words).filter((t) => /[\u0621-\u064a]/.test(t))).toEqual([]);
}, 60_000);
