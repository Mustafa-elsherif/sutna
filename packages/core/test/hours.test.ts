import { beforeAll, expect, test } from "vitest";
import type { Day, Hours } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let hala: Someone, mona: Someone, omar: Someone, ziad: Someone;
beforeAll(async () => {
  w = await world();
  hala = await w.person("Hala", { role: "professor", class_of: null });
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
});

const minute = Math.ceil(Date.now() / 60_000) * 60_000;
const at = (hours: number) => new Date(minute + hours * 3_600_000).toISOString();
let day = 0;
/** An hour in four turns, each time on another day. */
const anHour = (more = {}) => {
  day += 24;
  return { place: "مكتب ٢١٤", starts_at: at(day), ends_at: at(day + 1), minutes: 15, ...more };
};
const offer = async (more = {}): Promise<Hours> => (await hala.post("/hours", anHour(more))).first;

test("eleven in the morning stays eleven when the clocks change", async () => {
  // Egypt puts its clocks forward on the last Friday of April.
  const { made } = await hala.post("/hours", {
    place: "مكتب ٢١٤",
    starts_at: "2028-04-26T11:00:00+02:00",
    ends_at: "2028-04-26T12:00:00+02:00",
    minutes: 20,
    weeks: 2,
  });
  expect(made).toBe(2);
  const all: Hours[] = (await mona.get(`/hours?of=${hala.id}`)).filter((h: Hours) => h.starts_at.startsWith("2028"));
  expect(all.map((h) => new Date(h.starts_at).toISOString())).toEqual(["2028-04-26T09:00:00.000Z", "2028-05-03T08:00:00.000Z"]);
  expect(all[1]?.turns.map((t) => new Date(t.at).toISOString().slice(11, 16))).toEqual(["08:00", "08:20", "08:40"]);
});

test("only who teaches or works here offers hours, in whole turns, and never two at once", async () => {
  expect((await mona.try("POST", "/hours", anHour())).status).toBe(403);
  expect((await hala.try("POST", "/hours", anHour({ minutes: 45 }))).status).toBe(400);
  expect((await hala.try("POST", "/hours", anHour({ starts_at: at(-2), ends_at: at(-1) }))).body.error).toBe("already-past");
  const h = await offer();
  const crossing = { place: "معمل ٣", starts_at: h.turns[2]?.at, ends_at: at(day + 1.5), minutes: 60 };
  const answer = await hala.try("POST", "/hours", crossing);
  expect([answer.status, answer.body.error]).toEqual([409, "hours-crossed"]);
});

test("two reach for one turn, and one gets it", async () => {
  const h = await offer();
  const answers = await Promise.all([mona, omar].map((p) => p.try("PUT", `/hours/${h.id}/turns/1`, { words: "مشروع" })));
  expect(answers.map((a) => a.status).toSorted()).toEqual([200, 409]);
  expect(answers.find((a) => a.status === 409)?.body.error).toBe("turn-taken");
});

test("that a turn is taken is seen by all, and by whom only by the one who keeps the hours", async () => {
  const h = await offer();
  await mona.put(`/hours/${h.id}/turns/0`, { words: "عايزة أسيب المادة" });
  const seen = (await omar.get(`/hours?of=${hala.id}`)).find((x: Hours) => x.id === h.id);
  expect(seen.my_turn).toBeNull();
  expect(seen.turns.map((t: Hours["turns"][number]) => [t.taken, t.by])).toEqual([
    [true, null],
    [false, null],
    [false, null],
    [false, null],
  ]);
  expect(await omar.sql((sql) => sql`select * from turns where hour = ${h.id}`)).toEqual([]);
  expect(JSON.stringify(seen)).not.toContain("Mona");
  const kept = (await hala.get("/hours?mine=true")).find((x: Hours) => x.id === h.id);
  expect(kept.turns[0].by).toMatchObject({ name: "Mona", words: "عايزة أسيب المادة" });
  expect((await hala.get("/notices")).items[0]).toMatchObject({ kind: "hours-taken", actor: { name: "Mona" } });
  // Nobody gives back a turn that is not theirs.
  expect((await omar.try("DELETE", `/hours/${h.id}/turns/0`)).status).toBe(404);
});

test("taking another turn gives back the first, and is not news twice", async () => {
  const h = await offer();
  await mona.put(`/hours/${h.id}/turns/0`);
  const before = (await hala.get("/counts")).notices;
  expect(await mona.put(`/hours/${h.id}/turns/3`)).toMatchObject({ my_turn: 3 });
  expect((await hala.get("/counts")).notices).toBe(before);
  // The one that was held stays held when the other has gone to someone else.
  await omar.put(`/hours/${h.id}/turns/2`);
  expect((await mona.try("PUT", `/hours/${h.id}/turns/2`)).status).toBe(409);
  const mine = (await mona.get("/hours?mine=true")).find((x: Hours) => x.id === h.id);
  expect(mine.my_turn).toBe(3);
  await mona.del(`/hours/${h.id}/turns/3`);
  expect(await ziad.put(`/hours/${h.id}/turns/3`)).toMatchObject({ my_turn: 3 });
});

test("hours that are called off say so to whoever was coming, and take no more", async () => {
  const h = await offer();
  await mona.put(`/hours/${h.id}/turns/0`);
  expect((await omar.try("DELETE", `/hours/${h.id}`)).status).toBe(404);
  await hala.del(`/hours/${h.id}`);
  expect((await mona.get("/notices")).items[0]).toMatchObject({ kind: "hours-off", actor: { name: "Hala" }, words: "مكتب ٢١٤" });
  expect((await omar.try("PUT", `/hours/${h.id}/turns/1`)).status).toBe(403);
  expect((await omar.get(`/hours?of=${hala.id}`)).map((x: Hours) => x.id)).not.toContain(h.id);
});

test("a turn that has begun, or that is not there, is not given", async () => {
  const h = await offer();
  await w.owner(
    (sql) =>
      sql`update hours set starts_at = now() - interval '20 minutes', ends_at = now() + interval '40 minutes' where id = ${h.id}`,
  );
  expect((await mona.try("PUT", `/hours/${h.id}/turns/1`)).status).toBe(403);
  expect((await mona.try("PUT", `/hours/${h.id}/turns/4`)).status).toBe(403);
  expect((await hala.try("PUT", `/hours/${h.id}/turns/2`)).status).toBe(403);
  await mona.put(`/hours/${h.id}/turns/2`);
  const day: Day = await mona.get("/day");
  expect(day.hours.map((x) => [x.id, x.my_turn])).toEqual([[h.id, 2]]);
});

test("whoever is blocked does not see the hours, nor that they are there", async () => {
  const other = await w.person("Karim", { role: "assistant", class_of: null });
  const { first } = await other.post("/hours", anHour());
  await other.put(`/people/${ziad.id}/block`);
  expect(await ziad.get(`/hours?of=${other.id}`)).toEqual([]);
  expect((await ziad.try("PUT", `/hours/${first.id}/turns/0`)).status).toBe(403);
});
