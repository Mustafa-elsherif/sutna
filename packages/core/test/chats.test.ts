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
  await omar.post(`/chats/${chat.id}/messages`, { words: "تعالى" });
  const m: Message = await mona.post(`/chats/${chat.id}/messages`, { words: "غلط" });
  await mona.del(`/messages/${m.id}`);
  expect((await omar.get(`/chats/${chat.id}/messages`)).items.map((x: Message) => x.words)).toEqual(["تعالى", "فاضي نذاكر؟"]);
  await omar.put(`/people/${mona.id}/block`);
  expect((await mona.try("POST", `/chats/${chat.id}/messages`, { words: "ليه؟" })).status).toBe(403);
  expect((await omar.get(`/chats/${chat.id}/messages`)).items.map((x: Message) => x.words)).toEqual(["تعالى"]);
});

test("a stranger says one thing, in words, and then waits", async () => {
  const [rana, hany, lina] = [await w.person("Rana"), await w.person("Hany"), await w.person("Lina")];
  const chat = await hany.post("/chats", { people: [rana.id] });
  const say = (who: Someone, more: object) => who.try("POST", `/chats/${chat.id}/messages`, more);
  const photo = await hany.picture();
  expect((await say(hany, { picture: photo.id })).body.error).toBe("words-first");
  expect((await say(hany, { words: "بص هنا https://example.com" })).body.error).toBe("words-first");
  expect((await say(hany, { words: "مساء الخير، عندي سؤال عن المقرر" })).status).toBe(200);
  expect((await hany.get(`/chats/${chat.id}`)).waits).toBe(true);
  expect((await say(hany, { words: "ليه مش بتردي؟" })).body.error).toBe("wait-for-them");
  // Not by going round the page either.
  await expect(hany.sql((sql) => sql`insert into messages (chat, words) values (${chat.id}, 'تاني')`)).rejects.toMatchObject({
    code: "55000",
  });

  // She declines. He is not told, nothing more reaches her, and it is gone from her list.
  await rana.put(`/chats/${chat.id}/declined`);
  expect(await rana.get("/chats")).toEqual([]);
  expect((await say(hany, { words: "طيب" })).body.error).toBe("wait-for-them");
  expect((await hany.get("/chats"))[0]).toMatchObject({ id: chat.id, open: true, waits: true });
  expect((await hany.get("/notices")).items).toEqual([]);

  // Another who is accepted goes on as anybody does.
  const other = await lina.post("/chats", { people: [rana.id] });
  await lina.post(`/chats/${other.id}/messages`, { words: "أهلا يا رنا" });
  await rana.patch(`/chats/${other.id}`, { known: true });
  expect((await lina.get(`/chats/${other.id}`)).waits).toBe(false);
  await lina.post(`/chats/${other.id}/messages`, { words: "تمام" });
});

test("who may write first is for each to say", async () => {
  const [sara, tamer] = [await w.person("Sara"), await w.person("Tamer")];
  await sara.patch("/me", { may_message: "followed" });
  expect((await tamer.get(`/people/${sara.id}`)).takes_messages).toBe(false);
  expect((await tamer.try("POST", "/chats", { people: [sara.id] })).body.error).toBe("not-taking-messages");
  const circle = await tamer.post("/chats", { people: [sara.id, omar.id], title: "شلة" });
  expect(circle.people.map((p: { name: string }) => p.name)).not.toContain("Sara");
  await sara.put(`/people/${tamer.id}/follow`);
  expect((await tamer.post("/chats", { people: [sara.id] })).id).toBeTruthy();
  await sara.patch("/me", { may_message: "nobody" });
  const late = await w.person("Late");
  await sara.put(`/people/${late.id}/follow`);
  expect((await late.try("POST", "/chats", { people: [sara.id] })).body.error).toBe("not-taking-messages");
  // One who takes no messages may still write.
  const chat = await sara.post("/chats", { people: [late.id] });
  await sara.post(`/chats/${chat.id}/messages`, { words: "أهلا" });
  await late.post(`/chats/${chat.id}/messages`, { words: "أهلا بيكي" });
});

test("a post is passed on, a message is answered and liked, and nobody sees through a message what they may not open", async () => {
  const [aya, basma] = [await w.person("Aya B"), await w.person("Basma", { class_of: 2027 })];
  const chat = await aya.post("/chats", { people: [basma.id] });
  await basma.patch(`/chats/${chat.id}`, { known: true });
  const ours = await aya.post("/posts", { words: "للدفعة فقط", audience: "class" });
  await aya.post(`/chats/${chat.id}/messages`, { post: ours.id });
  const [got]: Message[] = (await basma.get(`/chats/${chat.id}/messages`)).items;
  expect(got).toMatchObject({ words: "", post: null });
  const open = await aya.post("/posts", { words: "للجميع" });
  const sent: Message = await aya.post(`/chats/${chat.id}/messages`, { post: open.id, words: "شوفي" });
  expect(sent.post).toMatchObject({ id: open.id, words: "للجميع", author: { name: "Aya B" } });
  const back: Message = await basma.post(`/chats/${chat.id}/messages`, { words: "حلو", answers: sent.id });
  expect(back.answers).toMatchObject({ id: sent.id, words: "شوفي", mine: false });
  await basma.put(`/messages/${sent.id}/heart`, { on: true });
  expect((await aya.get(`/chats/${chat.id}/messages`)).items[1]).toMatchObject({ hearts: 1, hearted: false });
  expect((await omar.try("PUT", `/messages/${sent.id}/heart`, { on: true })).status).toBe(403);
});

test("one who turns read receipts off is not told of", async () => {
  const [mai, noor] = [await w.person("Mai"), await w.person("Noor")];
  const chat = await mai.post("/chats", { people: [noor.id] });
  await mai.post(`/chats/${chat.id}/messages`, { words: "صباح الخير" });
  await noor.patch(`/chats/${chat.id}`, { known: true });
  await noor.patch("/me", { receipts: false });
  await noor.put(`/chats/${chat.id}/read`);
  expect((await mai.get(`/chats/${chat.id}`)).read).toEqual([]);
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
