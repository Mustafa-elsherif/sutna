import type { Hono } from "hono";
import { z } from "zod";
import { part, type Sql } from "../db.ts";
import { byId, type Doing, type Env, id, moment, one, Refusal, said } from "../kit.ts";
import { tell } from "../notify.ts";
import type { Hours } from "../types.ts";

const LONGEST = 8 * 60;
const NewHours = z
  .object({
    place: said(2, 120),
    words: said(0, 300).default(""),
    starts_at: moment,
    ends_at: moment,
    minutes: z.literal([10, 15, 20, 30, 45, 60]),
    /** The same hours each week, for so many weeks. */
    weeks: z.number().int().min(1).max(16).default(1),
  })
  .refine(({ starts_at, ends_at, minutes }) => {
    const long = (Date.parse(ends_at) - Date.parse(starts_at)) / 60_000;
    return long >= minutes && long <= LONGEST && long % minutes === 0;
  });
const Turn = z.object({ id, n: z.coerce.number().int().min(0).max(48) });

const hours = async (sql: Sql, which: string) =>
  one(await sql<{ item: Hours }>`select app.hours(h) as item from hours h where h.id = ${which}`).item;

export function officeHours(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/hours",
    doing("read", z.object({ of: id.optional(), mine: z.stringbool().default(false) }), async ({ sql, input }) =>
      (
        await sql<{ item: Hours }>`
          select app.hours(h) as item from (
            select h.* from hours h join people p on p.id = h.owner
            where h.ends_at > now() and h.off_at is null and ${
              input.of
                ? part`h.owner = ${input.of}`
                : input.mine
                  ? part`(h.owner = app.me() or exists (select from turns t where t.hour = h.id and t.person = app.me()))`
                  : // Those of one's own school, and for who has none, of everyone.
                    part`h.starts_at < now() + interval '14 days'
                         and p.school is not distinct from coalesce((select m.school from people m where m.id = app.me()), p.school)`
            }
            order by h.starts_at limit 40
          ) h order by h.starts_at`
      ).map((r) => r.item),
    ),
  );
  app.post(
    "/hours",
    doing("meet", NewHours, async ({ sql, input }) => {
      if (Date.parse(input.starts_at) < Date.now()) throw new Refusal(400, "already-past");
      // Eleven in the morning stays eleven in the morning when the clocks change.
      const made = await sql<{ id: string; again: boolean }>`
        insert into hours (place, words, starts_at, ends_at, minutes)
        select ${input.place}, ${input.words},
               (${input.starts_at}::timestamptz at time zone 'Africa/Cairo' + w * interval '7 days') at time zone 'Africa/Cairo',
               (${input.ends_at}::timestamptz at time zone 'Africa/Cairo' + w * interval '7 days') at time zone 'Africa/Cairo',
               ${input.minutes}
        from generate_series(0, ${input.weeks}::int - 1) w returning id`;
      const [crossed] = await sql`
        select from hours a join hours b on b.owner = a.owner and b.id <> a.id and b.off_at is null
                                        and b.starts_at < a.ends_at and b.ends_at > a.starts_at
        where a.id = any(${made.map((h) => h.id)}::uuid[]) limit 1`;
      if (crossed) throw new Refusal(409, "hours-crossed");
      return { made: made.length, first: await hours(sql, (made[0] as { id: string }).id) };
    }),
  );
  app.delete(
    "/hours/:id",
    doing("write", byId, async (a) => {
      const { sql, input } = a;
      const waiting = await sql<{ person: string }>`select person from turns where hour = ${input.id} and person <> app.me()`;
      const { place } = one(
        await sql<{ place: string }>`update hours set off_at = now() where id = ${input.id} and off_at is null returning place`,
      );
      await tell(
        a,
        waiting.map((t) => t.person),
        "hours-off",
        { words: place },
      );
    }),
  );
  app.put(
    "/hours/:id/turns/:n",
    doing("meet", Turn.extend({ words: said(0, 300, { contact: true }).default("") }), async (a) => {
      const { sql, input } = a;
      // Taking another turn gives back the one that was held.
      const [held] = await sql`delete from turns where hour = ${input.id} and person = app.me() returning n`;
      await sql`insert into turns (hour, n, words) values (${input.id}, ${input.n}, ${input.words})`.catch(
        (e: { code?: string }) => {
          throw e.code === "23505" ? new Refusal(409, "turn-taken") : e;
        },
      );
      const found = await hours(sql, input.id);
      if (!held) await tell(a, [found.owner.id], "hours-taken", { words: input.words || found.place });
      return found;
    }),
  );
  app.delete(
    "/hours/:id/turns/:n",
    doing("write", Turn, async (a) => {
      const { sql, input, who } = a;
      const { person } = one(
        await sql<{ person: string }>`delete from turns where hour = ${input.id} and n = ${input.n} returning person`,
      );
      const found = await hours(sql, input.id);
      if (person !== who.id) await tell(a, [person], "hours-off", { words: found.place });
      return found;
    }),
  );
}
