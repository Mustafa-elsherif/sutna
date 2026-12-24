import { beforeAll, expect, test } from "vitest";
import type { Member, Room } from "../src/types.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, ziad: Someone;
beforeAll(async () => {
  w = await world();
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
});

test("an open room is walked into, read by all, and written in only by those inside", async () => {
  const room: Room = await mona.post("/rooms", { name: "نادي الروبوتات", kind: "club" });
  expect(room).toMatchObject({ part: "owner", members: 1, can_write: true });
  const p = await mona.post("/posts", { room: room.id, words: "أول اجتماع الأحد" });
  expect((await omar.get(`/rooms/${room.id}/posts`)).items).toHaveLength(1);
  expect((await omar.try("POST", "/posts", { room: room.id, words: "أنا برا" })).status).toBe(403);
  expect((await omar.try("POST", `/posts/${p.id}/remarks`, { words: "أنا برا" })).status).toBe(403);
  expect(await omar.put(`/rooms/${room.id}/me`)).toMatchObject({ part: "member", members: 2 });
  await omar.post(`/posts/${p.id}/remarks`, { words: "جاي" });
  await mona.post("/posts", { room: room.id, words: "هاتوا لابتوباتكم" });
  expect((await omar.get("/rooms")).mine).toMatchObject([{ name: "نادي الروبوتات", new_posts: 1 }]);
  await omar.get(`/rooms/${room.id}/posts`);
  expect((await omar.get("/rooms")).mine).toMatchObject([{ new_posts: 0 }]);
});

test("behind a door one asks, and only its leads let one in", async () => {
  const room: Room = await mona.post("/rooms", { name: "مشروع التخرج", kind: "project", door: "ask" });
  const p = await mona.post("/posts", { room: room.id, words: "سر المهنة" });
  expect((await omar.try("GET", `/posts/${p.id}`)).status).toBe(404);
  expect(await omar.put(`/rooms/${room.id}/me`)).toMatchObject({ state: "asked", part: null, members: 1 });
  expect((await omar.get(`/rooms/${room.id}/posts`)).items).toEqual([]);
  expect((await mona.get("/notices")).items[0]).toMatchObject({ kind: "room-asked", actor: { name: "Omar" } });
  // Nobody lets themselves in, however they put it.
  expect((await omar.try("PATCH", `/rooms/${room.id}/members/${omar.id}`, { let_in: true })).status).toBe(403);
  await expect(omar.sql((sql) => sql`update members set state = 'in' where person = ${omar.id}`)).rejects.toMatchObject({
    code: "42501",
  });
  await expect(ziad.sql((sql) => sql`insert into members (room, person) values (${room.id}, ${ziad.id})`)).rejects.toMatchObject({
    code: "42501",
  });
  await mona.patch(`/rooms/${room.id}/members/${omar.id}`, { let_in: true });
  expect((await omar.get(`/posts/${p.id}`)).words).toBe("سر المهنة");
  expect((await omar.get("/notices")).items[0]).toMatchObject({ kind: "room-in", words: "مشروع التخرج" });
});

test("a hidden room is not there for who has not been invited", async () => {
  const room: Room = await mona.post("/rooms", { name: "مفاجأة عيد ميلاد", kind: "interest", door: "hidden" });
  expect((await omar.try("GET", `/rooms/${room.id}`)).status).toBe(404);
  expect((await omar.get("/search?q=مفاجأة")).rooms).toEqual([]);
  expect((await omar.try("POST", `/rooms/${room.id}/invite`, { people: [ziad.id] })).status).toBe(404);
  await mona.post(`/rooms/${room.id}/invite`, { people: [omar.id] });
  expect((await omar.get("/rooms")).mine[0]).toMatchObject({ name: "مفاجأة عيد ميلاد", state: "invited", can_write: false });
  // The one who invites cannot also accept.
  await expect(
    mona.sql((sql) => sql`update members set state = 'in' where person = ${omar.id} and room = ${room.id}`),
  ).rejects.toMatchObject({
    code: "42501",
  });
  expect(await omar.put(`/rooms/${room.id}/me`)).toMatchObject({ part: "member" });
  // A room that one is in is shown on one's page, but never a hidden one.
  expect(JSON.stringify((await ziad.get(`/people/${omar.id}`)).rooms)).not.toContain("مفاجأة");
});

test("leads lead, the owner stays, and the keys are handed over", async () => {
  const room: Room = await mona.post("/rooms", { name: "مكتب شؤون الطلبة", kind: "office", only_leads: true });
  await omar.put(`/rooms/${room.id}/me`);
  await ziad.put(`/rooms/${room.id}/me`);
  expect((await omar.try("POST", "/posts", { room: room.id, words: "ممكن؟" })).status).toBe(403);
  await expect(omar.sql((sql) => sql`update members set part = 'lead' where person = ${omar.id}`)).rejects.toMatchObject({
    code: "42501",
  });
  await mona.patch(`/rooms/${room.id}/members/${omar.id}`, { part: "lead" });
  await omar.post("/posts", { room: room.id, kind: "notice", words: "الامتحانات اتأجلت أسبوع" });
  expect((await ziad.get("/notices")).items[0]).toMatchObject({ kind: "room-post", words: "الامتحانات اتأجلت أسبوع" });
  expect((await omar.try("DELETE", `/rooms/${room.id}/members/${mona.id}`)).status).toBe(404);
  expect((await mona.try("DELETE", `/rooms/${room.id}/me`)).body.error).toBe("owner-stays");
  expect((await omar.try("PUT", `/rooms/${room.id}/owner`, { person: omar.id })).status).toBe(403);
  await mona.put(`/rooms/${room.id}/owner`, { person: omar.id });
  const members: Member[] = await ziad.get(`/rooms/${room.id}/members`);
  expect(members.map((m) => [m.name, m.part])).toEqual([
    ["Omar", "owner"],
    ["Mona", "lead"],
    ["Ziad", "member"],
  ]);
  await omar.del(`/rooms/${room.id}/members/${ziad.id}`);
  expect((await mona.get(`/rooms/${room.id}`)).members).toBe(2);
});

test("a closed room is read and not written, and only an administrator calls a room official", async () => {
  const room: Room = await mona.post("/rooms", { name: "كورس قديم", kind: "course" });
  expect((await mona.try("PUT", `/desk/rooms/${room.id}`, { official: true })).status).toBe(403);
  const admin = await w.person("Dean", { role: "staff", admin: true });
  await admin.put(`/desk/rooms/${room.id}`, { official: true });
  expect(await mona.patch(`/rooms/${room.id}`, { name: "كورس قديم", closed: true })).toMatchObject({
    official: true,
    closed: true,
    can_write: false,
  });
  expect((await mona.try("POST", "/posts", { room: room.id, words: "حد هنا؟" })).status).toBe(403);
  expect((await omar.try("PUT", `/rooms/${room.id}/me`)).body.error).toBe("closed");
});
