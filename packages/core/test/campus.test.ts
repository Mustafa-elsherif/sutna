import { beforeAll, expect, test } from "vitest";
import type { CampusEvent } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, ziad: Someone, sara: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
  sara = await w.person("Sara");
});

const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const workshop = (more = {}) => ({ title: "ورشة لحام", place: "معمل ٣", starts_at: at(24), ends_at: at(26), ...more });

test("one says one is going or interested, changes one's mind, and speaks for nobody else", async () => {
  const e: CampusEvent = await mona.post("/events", workshop());
  expect(await omar.put(`/events/${e.id}/me`)).toMatchObject({ my_state: "going", going: 1 });
  expect(await ziad.put(`/events/${e.id}/me`, { state: "interested" })).toMatchObject({ my_state: "interested", going: 1 });
  expect(await ziad.put(`/events/${e.id}/me`, { state: "going" })).toMatchObject({ my_state: "going", going: 2 });
  expect(await omar.del(`/events/${e.id}/me`)).toMatchObject({ my_state: null, going: 1 });
  await sara.sql((sql) => sql`update guests set state = 'interested' where person = ${ziad.id}`);
  expect((await mona.get(`/events/${e.id}/guests`)).map((g: { name: string; state: string }) => [g.name, g.state])).toEqual([
    ["Ziad", "going"],
  ]);
  await expect(
    sara.sql((sql) => sql`insert into guests (event, person, state) values (${e.id}, ${omar.id}, 'going')`),
  ).rejects.toMatchObject({ code: "42501" });
});

test("an event that is called off says so to its guests, and takes no more", async () => {
  const e: CampusEvent = await mona.post("/events", workshop());
  await omar.put(`/events/${e.id}/me`, { state: "interested" });
  expect((await omar.try("DELETE", `/events/${e.id}`)).status).toBe(404);
  await mona.del(`/events/${e.id}`);
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "event-off", words: "ورشة لحام" });
  expect((await ziad.try("PUT", `/events/${e.id}/me`)).status).toBe(403);
  expect((await mona.try("POST", "/events", workshop({ ends_at: at(1) }))).status).toBe(400);
});

test("today is what is on in the next two days", async () => {
  const day = await sara.get("/day");
  expect(day.events.map((e: CampusEvent) => e.title)).toContain("ورشة لحام");
});
