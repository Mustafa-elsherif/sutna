import type { Hono } from "hono";
import { z } from "zod";
import { byId, type Doing, type Env, id, nothingMore, one, Refusal, said } from "../kit.ts";
import { tell } from "../notify.ts";
import type { Card, Story, Teller } from "../types.ts";

/** A picture or a few words that go by themselves after a day. */
export function stories(app: Hono<Env>, doing: Doing): void {
  /** Those whose stories are open now: one's own first, then who has something one has not seen. */
  app.get(
    "/stories",
    doing("read", nothingMore, async ({ sql }) =>
      (
        await sql<{ item: Teller }>`
          select jsonb_build_object('who', app.card(t.author), 'mine', t.author = app.me(), 'fresh', t.fresh,
                                    'close', t.close, 'items', t.items) as item
          from (
            select s.author, jsonb_agg(app.story(s) order by s.id) as items, bool_or(s.audience = 'close') as close, max(s.id::text) as last,
                   s.author <> app.me() and bool_or(not exists (select from story_views v where v.story = s.id and v.person = app.me())) as fresh
            from stories s
            where s.ends_at > now() and (s.author = app.me() or s.author in (select f.followed from follows f where f.follower = app.me())
                                         or s.audience = 'close')
              and s.author not in (select m.muted from mutes m where m.person = app.me())
            group by s.author
          ) t order by t.author = app.me() desc, t.fresh desc, t.last desc limit 60`
      ).map((r) => r.item),
    ),
  );
  app.get(
    "/stories/of/:id",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Story }>`
          select app.story(s) as item from stories s where s.author = ${input.id} and s.ends_at > now() order by s.id`
      ).map((r) => r.item),
    ),
  );
  /** One's own, those that are over too, to choose from for a highlight. */
  app.get(
    "/me/stories",
    doing("read", nothingMore, async ({ sql }) =>
      (
        await sql<{
          item: Story;
        }>`select app.story(s) as item from stories s where s.author = app.me() order by s.id desc limit 100`
      ).map((r) => r.item),
    ),
  );
  app.post(
    "/stories",
    doing(
      "post",
      z.object({
        picture: id.nullable().default(null),
        words: said(0, 280).default(""),
        tint: z.enum(["purple", "coral", "teal", "night", "sand"]).default("purple"),
        audience: z.enum(["everyone", "followers", "close"]).default("followers"),
      }),
      async ({ sql, input }) => {
        if (!input.words && !input.picture) throw new Refusal(400, "nothing-written");
        const { id: made } = one(
          await sql<{ id: string }>`
            insert into stories (picture, words, tint, audience)
            values (${input.picture}, ${input.words}, ${input.tint}, ${input.audience}) returning id`,
        );
        return one(await sql<{ item: Story }>`select app.story(s) as item from stories s where s.id = ${made}`).item;
      },
    ),
  );
  app.delete(
    "/stories/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from stories where id = ${input.id} returning id`)),
  );
  app.put(
    "/stories/:id/seen",
    doing("read", byId, async ({ sql, input }) => void (await sql`select app.saw_story(${input.id})`)),
  );
  app.put(
    "/stories/:id/love",
    doing("react", z.object({ id, on: z.boolean() }), async (a) => {
      const { author } = one(await a.sql<{ author: string }>`select author from stories where id = ${a.input.id}`);
      await a.sql`select app.saw_story(${a.input.id}, ${a.input.on})`;
      if (a.input.on) await tell(a, [author], "story-love");
    }),
  );
  /** Who has seen it. The database answers only the one who told it. */
  app.get(
    "/stories/:id/views",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Card & { loved: boolean } }>`
          select app.card(v.person) || jsonb_build_object('loved', v.loved) as item from story_views v
          join stories s on s.id = v.story and s.author = app.me()
          where v.story = ${input.id} and app.seen(v.person) order by v.loved desc, v.at desc limit 500`
      ).map((r) => r.item),
    ),
  );

  const Highlight = z.object({ title: said(1, 24), stories: z.array(id).min(1).max(100) });
  app.get(
    "/highlights/:id",
    doing("read", byId, async ({ sql, input }) => {
      const { title } = one(await sql<{ title: string }>`select title from highlights where id = ${input.id}`);
      const items = await sql<{ item: Story }>`
        select app.story(s) as item from highlighted h join stories s on s.id = h.story where h.highlight = ${input.id} order by s.id`;
      return { id: input.id, title, items: items.map((r) => r.item) };
    }),
  );
  app.post(
    "/highlights",
    doing("write", Highlight, async ({ sql, input }) => {
      const made = one(await sql<{ id: string }>`insert into highlights (title) values (${input.title}) returning id`);
      await sql`insert into highlighted (highlight, story) select ${made.id}::uuid, s from unnest(${input.stories}::uuid[]) s`;
      return made;
    }),
  );
  app.put(
    "/highlights/:id",
    doing("write", Highlight.extend({ id }), async ({ sql, input }) => {
      one(await sql`update highlights set title = ${input.title} where id = ${input.id} returning id`);
      await sql`delete from highlighted where highlight = ${input.id} and story <> all(${input.stories}::uuid[])`;
      await sql`insert into highlighted (highlight, story) select ${input.id}::uuid, s from unnest(${input.stories}::uuid[]) s on conflict do nothing`;
    }),
  );
  app.delete(
    "/highlights/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from highlights where id = ${input.id} returning id`)),
  );
}
