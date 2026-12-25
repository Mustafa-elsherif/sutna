import { beforeAll, expect, test, vi } from "vitest";
import type { LiveEvent, Message } from "../src/types.ts";
import type { PushNote } from "../src/index.ts";
import { type Someone, type World, world } from "./world.ts";

let w: World;
let mona: Someone, omar: Someone, ziad: Someone;
const pushed: { endpoint: string; note: PushNote }[] = [];
beforeAll(async () => {
  w = await world({
    push: async ({ endpoint }, note) => {
      pushed.push({ endpoint, note });
      return endpoint.endsWith("old") ? "gone" : "sent";
    },
  });
  mona = await w.person("Mona");
  omar = await w.person("Omar");
  ziad = await w.person("Ziad");
});
const soon = () => new Promise((done) => setTimeout(done, 60));

test("two people talk, and nobody else hears", async () => {
  const chat = await mona.post("/chats", { people: [omar.id] });
  expect((await omar.post("/chats", { people: [mona.id] })).id).toBe(chat.id);
  expect(await omar.get("/chats")).toEqual([]);
  const heard: LiveEvent[] = [];
  const deaf: LiveEvent[] = [];
  w.host.live.listen(omar.id, (e) => heard.push(e));
  w.host.live.listen(ziad.id, (e) => deaf.push(e));
  const m: Message = await mona.post(`/chats/${chat.id}/messages`, { words: "فاضي نذاكر؟" });
  // The line says that something was said, and not what.
  await vi.waitFor(() => expect(heard).toEqual([{ kind: "message", chat: chat.id }]), 5_000);
  expect(deaf).toEqual([]);
  expect((await omar.get("/chats"))[0]).toMatchObject({ unread: 1, known: false, last: { words: "فاضي نذاكر؟", mine: false } });
  expect(await omar.get("/counts")).toMatchObject({ chats: 0, requests: 1 });
  for (const path of [`/chats/${chat.id}`, `/chats/${chat.id}/messages`]) {
    const answer = await ziad.try("GET", path);
    expect(answer.status === 404 || answer.body.items.length === 0).toBe(true);
  }
  expect((await ziad.try("POST", `/chats/${chat.id}/messages`, { words: "أنا كمان" })).status).toBe(403);
  expect(await ziad.sql((sql) => sql`select * from messages`)).toEqual([]);
  expect((await ziad.try("DELETE", `/messages/${m.id}`)).status).toBe(404);
});

test("a stranger is not told that the first message was read, until it is accepted", async () => {
  const chat = await ziad.post("/chats", { people: [mona.id] });
  await ziad.post(`/chats/${chat.id}/messages`, { words: "مساء الخير" });
  const heard: LiveEvent[] = [];
  const stop = w.host.live.listen(ziad.id, (e) => heard.push(e));
  await mona.put(`/chats/${chat.id}/read`);
  await soon();
  expect(heard).toEqual([]);
  expect((await ziad.get(`/chats/${chat.id}`)).read).toEqual([]);
  await mona.post(`/chats/${chat.id}/messages`, { words: "مساء النور" });
  await mona.put(`/chats/${chat.id}/read`);
  await vi.waitFor(() => expect(heard.map((e) => e.kind)).toEqual(["message", "read"]), 5_000);
  expect((await ziad.get(`/chats/${chat.id}`)).read).toMatchObject([{ person: mona.id }]);
  stop();
});

test("a circle has a name, grows, and is left", async () => {
  expect((await mona.try("POST", "/chats", { people: [omar.id, ziad.id] })).body.error).toBe("name-needed");
  const chat = await mona.post("/chats", { people: [omar.id], title: "شلة المكتبة" });
  await mona.post(`/chats/${chat.id}/people`, { people: [ziad.id] });
  await ziad.post(`/chats/${chat.id}/messages`, { words: "منورين" });
  const [found] = await omar.get("/chats");
  expect(found).toMatchObject({ title: "شلة المكتبة", unread: 1 });
  expect(found.people.map((p: { name: string }) => p.name).sort()).toEqual(["Mona", "Ziad"]);
  await omar.del(`/chats/${chat.id}`);
  expect((await omar.try("GET", `/chats/${chat.id}`)).status).toBe(404);
  const direct = (await mona.get("/chats")).find((c: { title: string | null }) => c.title === null);
  expect((await mona.try("DELETE", `/chats/${direct.id}`)).status).toBe(404);
});

test("a phone is called only for whoever is away, has accepted, and wants to hear it", async () => {
  const [aya, basem] = [await w.person("Aya"), await w.person("Basem")];
  const keys = { p256dh: "k", auth: "a" };
  await basem.put("/pushes", { endpoint: "https://fcm.googleapis.com/fcm/send/new", keys });
  await basem.put("/pushes", { endpoint: "https://fcm.googleapis.com/fcm/send/old", keys });
  // The server does not call whatever address it is given.
  for (const endpoint of [
    "https://169.254.169.254/latest",
    "https://fcm.googleapis.com.evil.example/x",
    "http://fcm.googleapis.com/x",
  ]) {
    expect((await basem.try("PUT", "/pushes", { endpoint, keys })).status, endpoint).toBe(400);
  }
  const chat = await aya.post("/chats", { people: [basem.id] });
  await aya.post(`/chats/${chat.id}/messages`, { words: "أول رسالة من حد ماتعرفوش" });
  await soon();
  expect(pushed).toEqual([]);
  await basem.patch(`/chats/${chat.id}`, { known: true });
  await aya.post(`/chats/${chat.id}/messages`, { words: "تاني رسالة" });
  const one = { title: "Aya", body: "تاني رسالة", path: `/messages/${chat.id}`, tag: `chat ${chat.id}` };
  await vi.waitFor(() => expect(pushed.map((p) => p.note)).toEqual([one, one]), 5_000);
  // The address that no longer answers is forgotten.
  await vi.waitFor(async () => {
    expect(await basem.sql((sql) => sql`select endpoint from pushes`)).toEqual([
      { endpoint: "https://fcm.googleapis.com/fcm/send/new" },
    ]);
  }, 5_000);
  pushed.length = 0;
  await basem.patch(`/chats/${chat.id}`, { hushed: true });
  await aya.post(`/chats/${chat.id}/messages`, { words: "تالت" });
  await aya.put(`/people/${basem.id}/follow`);
  await vi.waitFor(() => expect(pushed.map((p) => p.note.body)).toEqual(["بدأ Aya متابعتك"]), 5_000);
  pushed.length = 0;
  await basem.patch("/me", { quiet: ["follow", "cheer"], language: "en" });
  const p = await basem.post("/posts", { words: "Hello" });
  await aya.put(`/posts/${p.id}/cheer`, { kind: "like" });
  await aya.post(`/posts/${p.id}/remarks`, { words: "Welcome!" });
  await vi.waitFor(() => expect(pushed.map((x) => x.note.body)).toEqual(["Aya commented: Welcome!"]), 5_000);
});

test("what is taken back is gone, and a block closes a chat of two", async () => {
  const chat = await mona.post("/chats", { people: [omar.id] });
  const m: Message = await mona.post(`/chats/${chat.id}/messages`, { words: "غلط" });
  await mona.del(`/messages/${m.id}`);
  expect((await omar.get(`/chats/${chat.id}/messages`)).items.map((x: Message) => x.words)).toEqual(["فاضي نذاكر؟"]);
  await omar.put(`/people/${mona.id}/block`);
  expect((await mona.try("POST", `/chats/${chat.id}/messages`, { words: "ليه؟" })).status).toBe(403);
  expect((await omar.get(`/chats/${chat.id}/messages`)).items).toEqual([]);
});

test("many cheers are one line", async () => {
  const p = await ziad.post("/posts", { words: "نجحت" });
  for (const someone of [mona, await w.person("A1"), await w.person("A2")])
    await someone.put(`/posts/${p.id}/cheer`, { kind: "bravo" });
  const { items } = await ziad.get("/notices");
  expect(items[0]).toMatchObject({ kind: "cheer", others: 2, seen: false, actor: { name: "A2" } });
  expect((await ziad.get("/counts")).notices).toBeGreaterThanOrEqual(3);
  await ziad.put("/notices/seen");
  expect((await ziad.get("/counts")).notices).toBe(0);
});
