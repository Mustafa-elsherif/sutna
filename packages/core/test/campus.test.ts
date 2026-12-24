import { beforeAll, expect, test } from "vitest";
import type { CampusEvent, Ride } from "../src/types.ts";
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
const workshop = (more = {}) => ({ title: "ورشة لحام", place: "معمل ٣", starts_at: at(24), ends_at: at(26), seats: 2, ...more });

test("seats go to those who asked first, and a freed one to the first who waited", async () => {
  const e: CampusEvent = await mona.post("/events", workshop({ seats: 1 }));
  expect(await omar.put(`/events/${e.id}/me`)).toMatchObject({ my_state: "going", going: 1 });
  expect(await ziad.put(`/events/${e.id}/me`)).toMatchObject({ my_state: "waiting", going: 1 });
  expect(await sara.put(`/events/${e.id}/me`)).toMatchObject({ my_state: "waiting" });
  await omar.del(`/events/${e.id}/me`);
  expect(await ziad.get(`/events/${e.id}`)).toMatchObject({ my_state: "going", going: 1 });
  expect(await sara.get(`/events/${e.id}`)).toMatchObject({ my_state: "waiting" });
  expect((await ziad.get("/notices")).items[0]).toMatchObject({ kind: "event-in", actor: null, words: "ورشة لحام" });
  // More seats, and the queue moves by itself on the next change; nobody writes themselves in.
  await expect(sara.sql((sql) => sql`update guests set state = 'going'`)).rejects.toMatchObject({ code: "42501" });
  await expect(
    sara.sql((sql) => sql`insert into guests (event, person, state) values (${e.id}, ${sara.id}, 'going')`),
  ).rejects.toMatchObject({
    code: "42501",
  });
});

test("twenty people reach for five seats at once, and five get them", async () => {
  const e: CampusEvent = await mona.post("/events", workshop({ seats: 5 }));
  const crowd = await Promise.all(Array.from({ length: 20 }, (_, i) => w.person(`Guest ${i}`)));
  await Promise.all(crowd.map((g) => g.put(`/events/${e.id}/me`)));
  const guests = await mona.get(`/events/${e.id}/guests`);
  expect(guests.filter((g: { state: string }) => g.state === "going")).toHaveLength(5);
  expect(guests.filter((g: { state: string }) => g.state === "waiting")).toHaveLength(15);
});

test("a pass is the guest's own, opens the door once, and only the host reads it", async () => {
  const e: CampusEvent = await mona.post("/events", workshop());
  await omar.put(`/events/${e.id}/me`);
  const { pass } = await omar.get(`/events/${e.id}/pass`);
  expect((await ziad.get(`/events/${e.id}/pass`)).pass).toBeNull();
  await expect(mona.sql((sql) => sql`select pass from guests`)).rejects.toMatchObject({ code: "42501" });
  expect((await ziad.try("POST", `/events/${e.id}/check-in`, { pass })).status).toBe(403);
  expect(await mona.post(`/events/${e.id}/check-in`, { pass })).toMatchObject({ name: "Omar" });
  expect((await mona.try("POST", `/events/${e.id}/check-in`, { pass })).body.error).toBe("not-on-the-list");
  expect(await omar.get(`/events/${e.id}`)).toMatchObject({ came: true });
});

test("an event that is called off says so to its guests, and takes no more", async () => {
  const e: CampusEvent = await mona.post("/events", workshop());
  await omar.put(`/events/${e.id}/me`, { state: "maybe" });
  expect((await omar.try("DELETE", `/events/${e.id}`)).status).toBe(404);
  await mona.del(`/events/${e.id}`);
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "event-off", words: "ورشة لحام" });
  expect((await ziad.try("PUT", `/events/${e.id}/me`)).body.error).toBe("over");
  expect((await mona.try("POST", "/events", workshop({ ends_at: at(1) }))).status).toBe(400);
});

test("where a ride leaves from is told only to those who ride", async () => {
  const r: Ride = await mona.post("/rides", { way: "to", area: "العبور", spot: "قدام الجولف", leaves_at: at(12), seats: 1 });
  expect(r.spot).toBe("قدام الجولف");
  expect(await omar.put(`/rides/${r.id}/me`, { words: "ممكن مكان؟" })).toMatchObject({
    my_state: "asked",
    spot: null,
    riders: [],
  });
  await expect(omar.sql((sql) => sql`select spot from rides`)).rejects.toMatchObject({ code: "42501" });
  await ziad.put(`/rides/${r.id}/me`);
  expect((await ziad.try("PUT", `/rides/${r.id}/riders/${ziad.id}`, { yes: true })).status).toBe(403);
  expect(await mona.put(`/rides/${r.id}/riders/${omar.id}`, { yes: true })).toMatchObject({ taken: 1 });
  expect((await mona.try("PUT", `/rides/${r.id}/riders/${ziad.id}`, { yes: true })).body.error).toBe("full");
  expect(await omar.get("/rides?mine=true")).toMatchObject([{ my_state: "in", spot: "قدام الجولف" }]);
  // Who else rides is between them and the driver.
  expect(JSON.stringify(await ziad.get("/rides"))).not.toContain(omar.id);
  await omar.del(`/rides/${r.id}/me`);
  expect(await mona.put(`/rides/${r.id}/riders/${ziad.id}`, { yes: true })).toMatchObject({ taken: 1 });
  await mona.del(`/rides/${r.id}`);
  expect((await ziad.get("/notices")).items[0]).toMatchObject({ kind: "ride-off", words: "العبور" });
  expect((await omar.try("PUT", `/rides/${r.id}/me`)).status).toBe(403);
});

test("today is what is on in the next two days", async () => {
  const day = await sara.get("/day");
  expect(day.events.map((e: CampusEvent) => e.title)).toContain("ورشة لحام");
  expect(day.rides).toEqual({ to: 0, from: 0 });
});
