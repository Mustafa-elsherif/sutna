import type { Hono } from "hono";
import { z } from "zod";
import { nothing, part, type Part, type Sql } from "../db.ts";
import { type Act, byId, type Doing, type Env, flag, id, one, Refusal, said, text } from "../kit.ts";
import { tell, tellMentioned, tellWriter } from "../notify.ts";
import type { Page, Post, Remark } from "../types.ts";
import { settleMentions, tagsIn } from "../writing.ts";

const PAGE = 15;

/** Newest first, a page at a time, of whatever `where` picks among the posts the person may see. */
export async function pageOfPosts(sql: Sql, where: Part, before?: string, many = PAGE): Promise<Page<Post>> {
  const rows = await sql<{ item: Post }>`
    select app.post(p) as item from (
      select p.* from posts p where (${where}) ${before ? part`and p.id < ${before}` : nothing}
      order by p.id desc limit ${many + 1}
    ) p order by p.id desc`;
  const items = rows.slice(0, many).map((r) => r.item);
  return { items, next: rows.length > many ? (items.at(-1)?.id ?? null) : null };
}

/** What a person has chosen to hear: whom they follow, their rooms, what is written to their class,
 * program and school, and notices. In the order it was written, and nothing else decides. */
const MINE = part`
  (p.room is not null and p.room in (select m.room from members m where m.person = app.me() and m.state = 'in'))
  or (p.room is null and (
    p.author = app.me() or p.kind = 'notice' or p.audience in ('school', 'program', 'class')
    or p.author in (select f.followed from follows f where f.follower = app.me())))`;

const Audience = z.enum(["everyone", "school", "program", "class", "followers", "room"]);
const Kind = z.enum(["post", "question", "team", "lost", "found", "notice"]);
const Details = z
  .object({
    seats: z.number().int().min(1).max(12).optional(),
    skills: z.array(said(2, 40)).max(8).optional(),
    until: z.iso.date().optional(),
    place: said(2, 80).optional(),
  })
  .default({});

const NewPost = z.object({
  kind: Kind.default("post"),
  words: said(0, 5000, { long: true }).default(""),
  audience: Audience.default("everyone"),
  room: id.optional(),
  pictures: z.array(id).max(10).default([]),
  details: Details,
  poll: z.object({ choices: z.array(said(1, 80)).min(2).max(6), days: z.number().int().min(1).max(14) }).optional(),
  hidden: z.boolean().default(false),
});

async function write(a: Act<z.output<typeof NewPost>>): Promise<Post> {
  const { sql, who, input } = a;
  if (!input.words && input.pictures.length === 0) throw new Refusal(400, "nothing-written");
  if (input.poll && !input.words) throw new Refusal(400, "nothing-written");
  const audience = input.room ? "room" : input.audience;
  if (audience === "room" && !input.room) throw new Refusal(400, "not-understood");
  const audienceIs =
    audience === "school"
      ? who.school
      : audience === "program"
        ? who.program
        : audience === "class"
          ? String(who.class_of)
          : null;
  const { words, people } = await settleMentions(sql, input.words);

  const { id: post } = one(
    await sql<{ id: string }>`
      insert into posts (author, hidden, room, kind, words, audience, audience_is, details, poll_ends)
      values (${input.hidden ? null : who.id}, ${input.hidden}, ${input.room}, ${input.kind}, ${words}, ${audience}, ${audienceIs},
              ${JSON.stringify(input.details)}::jsonb,
              ${input.poll ? part`now() + make_interval(days => ${input.poll.days})` : null})
      returning id`,
  );
  if (input.pictures.length > 0) {
    await sql`insert into post_pictures (post, place, picture)
              select ${post}, n - 1, i from unnest(${input.pictures}::uuid[]) with ordinality t(i, n)`;
  }
  if (input.poll) {
    await sql`insert into poll_choices (post, place, words)
              select ${post}, n - 1, w from unnest(${input.poll.choices}::text[]) with ordinality t(w, n)`;
  }
  await tag(sql, post, words);

  await tellMentioned(a, people, post, { words, nameless: input.hidden });
  if (input.kind === "notice" && input.room) {
    const members = await sql<{ person: string }>`select person from members where room = ${input.room} and state = 'in'`;
    await tell(
      a,
      members.map((m) => m.person),
      "room-post",
      { post, room: input.room, words },
    );
  }
  return one(await sql<{ item: Post }>`select app.post(p) as item from posts p where p.id = ${post}`).item;
}

async function tag(sql: Sql, post: string, words: string): Promise<void> {
  await sql`delete from tags where post = ${post}`;
  const tags = tagsIn(words);
  if (tags.length > 0) {
    await sql`insert into tags (tag, post) select distinct app.plain(t), ${post}::uuid from unnest(${tags}::text[]) t on conflict do nothing`;
  }
}

export function posts(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/feed",
    doing("read", z.object({ view: z.enum(["mine", "all", "saved"]).default("mine"), before: id.optional() }), ({ sql, input }) =>
      pageOfPosts(
        sql,
        input.view === "mine"
          ? MINE
          : input.view === "all"
            ? part`p.room is null`
            : part`exists (select from saved s where s.post = p.id and s.person = app.me())`,
        input.before,
      ),
    ),
  );
  app.get(
    "/board/:kind",
    doing(
      "read",
      z.object({
        kind: z.enum(["question", "team", "lost", "found", "notice"]),
        open: flag.default(false),
        before: id.optional(),
      }),
      ({ sql, input }) =>
        pageOfPosts(
          sql,
          part`p.room is null and p.kind = ${input.kind} ${input.open ? part`and not p.settled` : nothing}`,
          input.before,
        ),
    ),
  );
  app.get(
    "/tags/:tag",
    doing("read", z.object({ tag: text(2, 50), before: id.optional() }), ({ sql, input }) =>
      pageOfPosts(sql, part`exists (select from tags t where t.post = p.id and t.tag = app.plain(${input.tag}))`, input.before),
    ),
  );
  app.get(
    "/tags",
    doing(
      "read",
      z.object({}),
      ({ sql }) => sql<{ tag: string; people: number }>`select tag, people::int from app.lively_tags(8)`,
    ),
  );

  app.post("/posts", doing("post", NewPost, write));
  app.get(
    "/posts/:id",
    doing(
      "read",
      byId,
      async ({ sql, input }) =>
        one(await sql<{ item: Post }>`select app.post(p) as item from posts p where p.id = ${input.id}`).item,
    ),
  );
  app.patch(
    "/posts/:id",
    doing(
      "write",
      z.object({
        id,
        words: said(0, 5000, { long: true }).optional(),
        details: Details.optional(),
        settled: z.boolean().optional(),
      }),
      async ({ sql, input }) => {
        if (input.words !== undefined) {
          const { words } = await settleMentions(sql, input.words);
          const { pictures } = one(
            await sql<{ pictures: number }>`
            update posts set words = ${words}, changed_at = now() where id = ${input.id}
            returning (select count(*)::int from post_pictures where post = posts.id) as pictures`,
          );
          if (!words && pictures === 0) throw new Refusal(400, "nothing-written");
          await tag(sql, input.id, words);
        }
        if (input.details) await sql`update posts set details = ${JSON.stringify(input.details)}::jsonb where id = ${input.id}`;
        if (input.settled !== undefined)
          one(await sql`update posts set settled = ${input.settled} where id = ${input.id} returning id`);
        return one(await sql<{ item: Post }>`select app.post(p) as item from posts p where p.id = ${input.id}`).item;
      },
    ),
  );
  app.delete(
    "/posts/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from posts where id = ${input.id} returning id`)),
  );

  const Cheer = z.object({ id, kind: z.enum(["like", "love", "bravo", "laugh", "sad", "idea"]).default("like") });
  app.put(
    "/posts/:id/cheer",
    doing("react", Cheer, async (a) => {
      await a.sql`insert into cheers (post, kind) values (${a.input.id}, ${a.input.kind})
                  on conflict (post, person) do update set kind = excluded.kind`;
      const { words } = one(await a.sql<{ words: string }>`select words from posts where id = ${a.input.id}`);
      await tellWriter(a, "cheer", a.input.id, { post: a.input.id, words });
    }),
  );
  app.delete(
    "/posts/:id/cheer",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`delete from cheers where post = ${input.id} and person = app.me()`),
    ),
  );
  app.get(
    "/posts/:id/cheers",
    doing(
      "read",
      byId,
      async ({ sql, input }) =>
        sql`select app.card(c.person) as person, c.kind from cheers c
          where c.post = ${input.id} and app.seen(c.person)
          order by exists (select from follows f where f.follower = app.me() and f.followed = c.person) desc limit 200`,
    ),
  );
  app.put(
    "/posts/:id/saved",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`insert into saved (post) values (${input.id}) on conflict do nothing`),
    ),
  );
  app.delete(
    "/posts/:id/saved",
    doing("react", byId, async ({ sql, input }) => void (await sql`delete from saved where post = ${input.id}`)),
  );
  app.post(
    "/posts/:id/vote",
    doing("react", z.object({ id, place: z.number().int().min(0).max(5) }), async ({ sql, input }) => {
      await sql`insert into poll_votes (post, place) values (${input.id}, ${input.place})`;
      return one(await sql<{ item: Post }>`select app.post(p) as item from posts p where p.id = ${input.id}`).item;
    }),
  );
  app.put(
    "/posts/:id/answer",
    doing("write", z.object({ id, remark: id.nullable() }), async (a) => {
      const { sql, input } = a;
      if (input.remark) one(await sql`select id from remarks where id = ${input.remark} and post = ${input.id}`);
      const { words } = one(
        await sql<{ words: string }>`
          update posts set answer = ${input.remark}, settled = ${input.remark !== null}
          where id = ${input.id} and kind = 'question' returning words`,
      );
      if (input.remark)
        await tellWriter(a, "answer", input.remark, { post: input.id, remark: input.remark, words, nameless: true });
    }),
  );

  app.get(
    "/posts/:id/remarks",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Remark }>`select app.remark(r) as item from (
          select * from remarks where post = ${input.id} order by id limit 500
        ) r order by r.id`
      ).map((r) => r.item),
    ),
  );
  app.post(
    "/posts/:id/remarks",
    doing("write", z.object({ id, words: said(1, 2000, { long: true }), parent: id.optional() }), async (a) => {
      const { sql, who, input } = a;
      const { words, people } = await settleMentions(sql, input.words);
      // Whoever asked without a name also answers without one. Nobody has to remember to.
      const { hidden } = one(await sql<{ hidden: boolean }>`select app.wrote(id) as hidden from posts where id = ${input.id}`);
      const { id: remark } = one(
        await sql<{ id: string }>`
          insert into remarks (post, parent, author, hidden, words)
          values (${input.id}, ${input.parent}, ${hidden ? null : who.id}, ${hidden}, ${words}) returning id`,
      );
      const about = { post: input.id, remark, words, nameless: hidden };
      if (input.parent) await tellWriter(a, "reply", input.parent, about);
      await tellWriter(a, "remark", input.id, { ...about, already: input.parent });
      await tellMentioned(a, people, input.id, about);
      return one(await sql<{ item: Remark }>`select app.remark(r) as item from remarks r where r.id = ${remark}`).item;
    }),
  );
  app.patch(
    "/remarks/:id",
    doing("write", z.object({ id, words: said(1, 2000, { long: true }) }), async ({ sql, input }) => {
      const { words } = await settleMentions(sql, input.words);
      one(await sql`update remarks set words = ${words}, changed_at = now() where id = ${input.id} returning id`);
      return one(await sql<{ item: Remark }>`select app.remark(r) as item from remarks r where r.id = ${input.id}`).item;
    }),
  );
  app.delete(
    "/remarks/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from remarks where id = ${input.id} returning id`)),
  );
  app.put(
    "/remarks/:id/cheer",
    doing("react", byId, async (a) => {
      await a.sql`insert into remark_cheers (remark) values (${a.input.id}) on conflict do nothing`;
      const { post, words } = one(
        await a.sql<{ post: string; words: string }>`select post, words from remarks where id = ${a.input.id}`,
      );
      await tellWriter(a, "remark-cheer", a.input.id, { post, remark: a.input.id, words });
    }),
  );
  app.delete(
    "/remarks/:id/cheer",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`delete from remark_cheers where remark = ${input.id} and person = app.me()`),
    ),
  );
}
