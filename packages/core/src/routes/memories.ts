import type { Hono } from "hono";
import { z } from "zod";
import { byId, classYear, day, type Doing, type Env, id, nothingMore, one, said, tint } from "../kit.ts";
import { nothing, part } from "../db.ts";
import { tell } from "../notify.ts";
import type { CampusEvent, Day, Hours, Letter, Moment, Page } from "../types.ts";

export function memories(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/moments",
    doing(
      "read",
      z.object({ class_of: classYear, before: day.optional(), after: id.optional() }),
      async ({ sql, input }): Promise<Page<Moment>> => {
        // The newest day first. A page ends between two pictures, so the mark holds the day and the picture.
        const rows = await sql<{ item: Moment }>`
        select app.moment(m) as item from (
          select * from moments where class_of = ${input.class_of}
          ${input.before && input.after ? part`and (taken_on, id) < (${input.before}::date, ${input.after}::uuid)` : nothing}
          order by taken_on desc, id desc limit 41
        ) m order by m.taken_on desc, m.id desc`;
        const items = rows.slice(0, 40).map((r) => r.item);
        const last = items.at(-1);
        return { items, next: rows.length > 40 && last ? `${last.taken_on} ${last.id}` : null };
      },
    ),
  );
  app.get(
    "/classes",
    doing(
      "read",
      nothingMore,
      ({ sql }) =>
        sql`select c.class_of, count(*)::int as moments, (array_agg(c.picture order by c.loves desc, c.id desc))[1:4] as pictures
          from moments c group by c.class_of order by c.class_of`,
    ),
  );
  app.post(
    "/moments",
    doing(
      "write",
      z.object({
        class_of: classYear,
        picture: id,
        words: said(0, 300).default(""),
        taken_on: day,
        event: id.nullable().default(null),
      }),
      async ({ sql, input }) => {
        const { id: made } = one(
          await sql<{ id: string }>`
            insert into moments (class_of, picture, words, taken_on, event)
            values (${input.class_of}, ${input.picture}, ${input.words}, ${input.taken_on}, ${input.event}) returning id`,
        );
        return one(await sql<{ item: Moment }>`select app.moment(m) as item from moments m where m.id = ${made}`).item;
      },
    ),
  );
  app.delete(
    "/moments/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from moments where id = ${input.id} returning id`)),
  );
  app.put(
    "/moments/:id/love",
    doing("react", byId, async (a) => {
      const { sql, input } = a;
      const made = await sql`insert into moment_loves (moment) values (${input.id}) on conflict do nothing returning moment`;
      const { adder } = one(await sql<{ adder: string | null }>`select adder from moments where id = ${input.id}`);
      if (made.length > 0 && adder) await tell(a, [adder], "moment-love");
    }),
  );
  app.delete(
    "/moments/:id/love",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`delete from moment_loves where moment = ${input.id} and person = app.me()`),
    ),
  );

  app.get(
    "/letters",
    doing("read", z.object({ class_of: classYear }), async ({ sql, input }) =>
      (
        await sql<{ item: Letter }>`
          select app.letter(l) as item from letters l where l.class_of = ${input.class_of}
          order by l.opens_on <= current_date desc, abs(l.opens_on - current_date) limit 200`
      ).map((r) => r.item),
    ),
  );
  app.get(
    "/letters/:id",
    doing(
      "read",
      byId,
      async ({ sql, input }) =>
        one(await sql<{ item: Letter }>`select app.letter(l) as item from letters l where l.id = ${input.id}`).item,
    ),
  );
  app.post(
    "/letters",
    doing(
      "write",
      z.object({
        class_of: classYear,
        title: said(2, 80),
        words: said(1, 4000, { long: true }),
        picture: id.nullable().default(null),
        opens_on: day,
        tint: tint.default("teal"),
      }),
      async ({ sql, input }) => {
        const { id: made } = one(
          await sql<{ id: string }>`
            insert into letters (class_of, title, opens_on, tint)
            values (${input.class_of}, ${input.title}, ${input.opens_on}, ${input.tint}) returning id`,
        );
        await sql`insert into letter_words (letter, words, picture) values (${made}, ${input.words}, ${input.picture})`;
        return one(await sql<{ item: Letter }>`select app.letter(l) as item from letters l where l.id = ${made}`).item;
      },
    ),
  );
  app.delete(
    "/letters/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from letters where id = ${input.id} returning id`)),
  );

  /** What today is like: what is on, who is driving, what opens, and what happened on this day. */
  app.get(
    "/day",
    doing("read", nothingMore, async ({ sql, who }): Promise<Day> => {
      const events = await sql<{ item: CampusEvent }>`
        select app.event(e) as item from (
          select * from events where off_at is null and ends_at > now() and starts_at < current_date + 2 order by starts_at limit 6
        ) e order by e.starts_at`;
      const rides = one(
        await sql<{ to: number; from: number }>`
          select count(*) filter (where way = 'to')::int as "to", count(*) filter (where way = 'from')::int as "from"
          from rides where off_at is null and leaves_at > now() and leaves_at < current_date + 2 and taken < seats`,
      );
      const hours = await sql<{ item: Hours }>`
        select app.hours(h) as item from hours h
        where h.off_at is null and h.ends_at > now() and h.starts_at < current_date + 2
          and exists (select from turns t where t.hour = h.id and (t.person = app.me() or h.owner = app.me()))
        order by h.starts_at limit 4`;
      const letters = await sql<{ item: Letter }>`
        select app.letter(l) as item from letters l
        where l.opens_on between current_date - 2 and current_date and (l.class_of = ${who.class_of}::int or l.author = app.me())
        order by l.opens_on desc limit 3`;
      const before = await sql<{ item: Moment }>`
        select app.moment(m) as item from (
          select * from moments
          where to_char(taken_on, 'MM-DD') = to_char(current_date, 'MM-DD') and taken_on < current_date - 300
          order by class_of = ${who.class_of}::int desc nulls last, loves desc limit 6
        ) m`;
      return {
        events: events.map((r) => r.item),
        rides,
        hours: hours.map((r) => r.item),
        letters: letters.map((r) => r.item),
        before: before.map((r) => r.item),
      };
    }),
  );
}
