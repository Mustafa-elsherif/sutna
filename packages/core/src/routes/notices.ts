import type { Hono } from "hono";
import { z } from "zod";
import { nothing, part } from "../db.ts";
import { type Doing, type Env, id, nothingMore, one } from "../kit.ts";
import type { Counts, Notice, Page } from "../types.ts";

/** The browsers' own push services. The server calls the address a browser gives it, so it takes
 * none that could make it call anything else. */
const PUSH_SERVICE =
  /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)\//;

/** Kinds that say the same thing when ten people do them. They are shown as one line. */
const FOLDS = ["cheer", "remark-cheer", "moment-love", "follow", "story-love", "room-asked"];

export function notices(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/counts",
    doing("read", nothingMore, async ({ sql }): Promise<Counts> =>
      one(
        await sql<Counts>`
          select (select count(*)::int from (select from notices where person = app.me() and seen_at is null limit 100) n) as notices,
                 (select count(*)::int from follow_asks where asked = app.me()) as asks,
                 count(*) filter (where known)::int as chats, count(*) filter (where not known)::int as requests
          from talkers t where t.person = app.me() and not t.hushed and not app.declined(t.chat)
            and exists (select from messages m where m.chat = t.chat and m.at > t.read_at and m.author is distinct from app.me())`,
      ),
    ),
  );
  app.get(
    "/notices",
    doing("read", z.object({ before: id.optional() }), async ({ sql, input }): Promise<Page<Notice>> => {
      const rows = await sql<Notice & { oldest: string }>`
        select (array_agg(id order by id desc))[1] as id, (array_agg(id order by id))[1] as oldest,
               uuid_extract_timestamp((array_agg(id order by id desc))[1]) as at, kind,
               app.card((array_agg(actor order by id desc))[1]) as actor,
               greatest(count(distinct actor)::int - 1, 0) as others,
               post, (array_agg(remark order by id desc))[1] as remark, room, event,
               (array_agg(words order by id desc))[1] as words, bool_and(seen_at is not null) as seen
        from (
          select * from notices where person = app.me() ${input.before ? part`and id < ${input.before}` : nothing}
          order by id desc limit 80
        ) n
        where actor is null or app.seen(actor)
        group by kind, post, room, event, (case when kind = any(${FOLDS}) then seen_at is null end),
                 (case when kind = any(${FOLDS}) then null else id end)
        order by 1 desc`;
      const items = rows.map(({ oldest: _, ...n }) => n);
      const last = rows.map((r) => r.oldest).sort()[0];
      return { items, next: rows.length >= 20 && last ? last : null };
    }),
  );
  app.put(
    "/notices/seen",
    doing("write", nothingMore, async ({ sql, host, who, after }) => {
      await sql`update notices set seen_at = now() where person = app.me() and seen_at is null`;
      after(() => host.live.tell([who.id], { kind: "counts" }));
    }),
  );

  app.get("/pushes", (c, next) => doing("read", nothingMore, async ({ host }) => ({ key: host.pushKey ?? null }))(c, next));
  app.put(
    "/pushes",
    doing(
      "write",
      z.object({
        endpoint: z.string().regex(PUSH_SERVICE).max(1000),
        keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(60) }),
      }),
      async ({ sql, input }) => {
        await sql`delete from pushes where endpoint = ${input.endpoint}`;
        await sql`insert into pushes (endpoint, keys) values (${input.endpoint}, ${JSON.stringify(input.keys)}::jsonb)`;
      },
    ),
  );
  app.delete(
    "/pushes",
    doing(
      "write",
      z.object({ endpoint: z.string().max(1000) }),
      async ({ sql, input }) => void (await sql`delete from pushes where endpoint = ${input.endpoint}`),
    ),
  );
}
