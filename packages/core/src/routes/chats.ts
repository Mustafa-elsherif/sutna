import type { Hono } from "hono";
import { z } from "zod";
import { asOwner, nothing, part, type Sql } from "../db.ts";
import type { PushAddress } from "../host.ts";
import { type Act, byId, type Doing, type Env, id, nothingMore, one, Refusal, said } from "../kit.ts";
import { push } from "../notify.ts";
import type { ChatCard, Message, Page } from "../types.ts";
import { readable } from "../writing.ts";

const chatsWhere = async (sql: Sql, only?: string) =>
  (
    await sql<{ item: ChatCard }>`
      select jsonb_build_object(
        'id', c.id, 'title', c.title, 'known', t.known, 'hushed', t.hushed, 'open', app.chat_open(c.id),
        'waits', c.pair is not null and exists (select from messages w where w.chat = c.id and w.author = app.me())
                 and app.not_yet(c.id),
        'people', coalesce((select jsonb_agg(app.card(o.person) order by o.since)
                            from talkers o where o.chat = c.id and o.person <> app.me() and app.seen(o.person)), '[]'),
        'last', (select jsonb_build_object('words', m.words, 'at', m.at, 'mine', coalesce(m.author = app.me(), false), 'picture', m.picture is not null, 'post', m.post is not null)
                 from messages m where m.chat = c.id order by m.id desc limit 1),
        'unread', (select count(*) from (
                     select from messages m where m.chat = c.id and m.at > t.read_at and m.author is distinct from app.me() limit 100) u)
      ) as item
      from talkers t join chats c on c.id = t.chat
      where t.person = app.me() ${only ? part`and c.id = ${only}` : part`and not app.declined(c.id) and (c.title is not null or exists (select from messages m where m.chat = c.id))`}
      order by c.last_at desc limit 200`
  ).map((r) => r.item);

const others = async (sql: Sql, chat: string) =>
  (await sql<{ person: string }>`select person from talkers where chat = ${chat} and person <> app.me()`).map((r) => r.person);

/** Call those who are not looking. Who turned the chat's sound off, or has not accepted it yet, is
 * not called. */
async function ring(a: Act<unknown>, chat: string, message: Message): Promise<void> {
  const { host, who } = a;
  const to = await asOwner(
    host.db,
    (sql) => sql<{ person: string; language: "ar" | "en"; actor: string; title: string | null; pushes: PushAddress[] }>`
      select t.person, p.language, w.name as actor, c.title,
             coalesce((select jsonb_agg(jsonb_build_object('endpoint', u.endpoint, 'keys', u.keys)) from pushes u where u.person = t.person), '[]') as pushes
      from talkers t join people p on p.id = t.person join chats c on c.id = t.chat join people w on w.id = ${who.id}
      where t.chat = ${chat} and t.person <> ${who.id} and t.known and not t.hushed and p.state = 'active'
        and not exists (select from blocks b where (b.blocker, b.blocked) in ((t.person, w.id), (w.id, t.person)))`,
  );
  for (const t of to) {
    if (host.live.isHere(t.person)) continue;
    await push(host, t.pushes, {
      title: t.title ? `${t.actor} · ${t.title}` : t.actor,
      body: message.words
        ? readable(message.words)
        : message.post
          ? t.language === "ar"
            ? "أرسل منشورًا"
            : "Shared a post"
          : t.language === "ar"
            ? "أرسل صورة"
            : "Sent a photo",
      path: `/messages/${chat}`,
      tag: `chat ${chat}`,
    });
  }
}

export function chats(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/chats",
    doing("read", nothingMore, ({ sql }) => chatsWhere(sql)),
  );
  app.post(
    "/chats",
    doing("meet", z.object({ people: z.array(id).min(1).max(49), title: said(1, 60).optional() }), async ({ sql, input }) => {
      const [first] = input.people;
      if (input.people.length > 1 && !input.title) throw new Refusal(400, "name-needed");
      const { chat } = input.title
        ? one(await sql<{ chat: string }>`select app.open_circle(${input.title}, ${input.people}::uuid[]) as chat`)
        : one(await sql<{ chat: string }>`select app.open_chat(${first}) as chat`);
      return one(await chatsWhere(sql, chat));
    }),
  );
  app.get(
    "/chats/:id",
    doing("read", byId, async ({ sql, input }) => {
      const chat = one(await chatsWhere(sql, input.id));
      const read = await sql<{ person: string; at: string }>`
        select person, read_at as at from talkers where chat = ${input.id} and person <> app.me() and read_at > '-infinity' and known and app.shows_reading(person)`;
      return { ...chat, read };
    }),
  );
  app.patch(
    "/chats/:id",
    doing(
      "write",
      z.object({ id, title: said(1, 60).optional(), hushed: z.boolean().optional(), known: z.literal(true).optional() }),
      async ({ sql, input }) => {
        if (input.title) one(await sql`update chats set title = ${input.title} where id = ${input.id} returning id`);
        if (input.hushed !== undefined)
          one(
            await sql`update talkers set hushed = ${input.hushed} where chat = ${input.id} and person = app.me() returning chat`,
          );
        if (input.known)
          one(await sql`update talkers set known = true where chat = ${input.id} and person = app.me() returning chat`);
        return one(await chatsWhere(sql, input.id));
      },
    ),
  );
  app.post(
    "/chats/:id/people",
    doing("meet", z.object({ id, people: z.array(id).min(1).max(48) }), async (a) => {
      const { sql, input, host } = a;
      await sql`select app.widen_circle(${input.id}, ${input.people}::uuid[])`;
      a.after(() => host.live.tell(input.people, { kind: "counts" }));
      return one(await chatsWhere(sql, input.id));
    }),
  );
  app.delete(
    "/chats/:id",
    doing("write", byId, async ({ sql, input }) =>
      one(await sql`delete from talkers where chat = ${input.id} and person = app.me() returning chat`),
    ),
  );

  app.get(
    "/chats/:id/messages",
    doing(
      "read",
      z.object({ id, before: id.optional(), after: id.optional() }),
      async ({ sql, input }): Promise<Page<Message>> => {
        const rows = await sql<{ item: Message }>`
        select app.message(m) as item from (
          select * from messages where chat = ${input.id}
          ${input.before ? part`and id < ${input.before}` : nothing} ${input.after ? part`and id > ${input.after}` : nothing}
          order by id desc limit 41
        ) m order by m.id desc`;
        const items = rows.slice(0, 40).map((r) => r.item);
        return { items, next: rows.length > 40 ? (items.at(-1)?.id ?? null) : null };
      },
    ),
  );
  app.post(
    "/chats/:id/messages",
    doing(
      "message",
      z.object({
        id,
        words: said(0, 4000, { long: true, contact: true }).default(""),
        picture: id.nullable().default(null),
        post: id.optional(),
        story: id.optional(),
        answers: id.optional(),
      }),
      async (a) => {
        const { sql, input, host } = a;
        if (!input.words && !input.picture && !input.post) throw new Refusal(400, "nothing-written");
        const { id: made } = one(
          await sql<{
            id: string;
          }>`insert into messages (chat, words, picture, post, story, answers)
               values (${input.id}, ${input.words}, ${input.picture}, ${input.post}, ${input.story}, ${input.answers}) returning id`,
        );
        const message = one(
          await sql<{ item: Message }>`select app.message(m) as item from messages m where m.id = ${made}`,
        ).item;
        const to = await others(sql, input.id);
        a.after(async () => {
          host.live.tell([...to, a.who.id], { kind: "message", chat: input.id });
          await ring(a, input.id, message);
        });
        return message;
      },
    ),
  );
  app.delete(
    "/messages/:id",
    doing("write", byId, async ({ sql, input, host, after }) => {
      const { chat } = one(await sql<{ chat: string }>`delete from messages where id = ${input.id} returning chat`);
      const to = await others(sql, chat);
      after(() => host.live.tell(to, { kind: "unsaid", chat, id: input.id }));
    }),
  );
  app.put(
    "/messages/:id/heart",
    doing("react", z.object({ id, on: z.boolean() }), async ({ sql, input, host, after }) => {
      if (input.on) await sql`insert into message_hearts (message) values (${input.id}) on conflict do nothing`;
      else await sql`delete from message_hearts where message = ${input.id} and person = app.me()`;
      const { chat } = one(await sql<{ chat: string }>`select chat from messages where id = ${input.id}`);
      const to = await others(sql, chat);
      after(() => host.live.tell(to, { kind: "message", chat }));
    }),
  );
  /** A stranger's message that is not wanted. The conversation closes, and they are not told. */
  app.put(
    "/chats/:id/declined",
    doing("react", byId, async ({ sql, input }) => void (await sql`select app.decline_chat(${input.id})`)),
  );
  app.put(
    "/chats/:id/read",
    doing("message", byId, async ({ sql, input, host, who, after }) => {
      const { at, known } = one(
        await sql<{ at: string; known: boolean }>`
          update talkers set read_at = clock_timestamp() where chat = ${input.id} and person = app.me() returning read_at as at, known and app.shows_reading(app.me()) as known`,
      );
      // A stranger is not told that their first message was read, and nobody is when one has turned it off.
      if (!known) return after(() => host.live.tell([who.id], { kind: "counts" }));
      const to = await others(sql, input.id);
      after(() => {
        host.live.tell(to, { kind: "read", chat: input.id, person: who.id, at });
        host.live.tell([who.id], { kind: "counts" });
      });
    }),
  );
  app.put(
    "/chats/:id/typing",
    doing("react", byId, async ({ sql, input, host, who, after }) => {
      const to = await others(sql, input.id);
      after(() => host.live.tell(to, { kind: "typing", chat: input.id, person: who.id }));
    }),
  );
}
