import type { Hono } from "hono";
import { z } from "zod";
import { part, type Sql } from "../db.ts";
import { byId, type Doing, type Env, id, moment, one, said, tint } from "../kit.ts";
import { tell } from "../notify.ts";
import type { CampusEvent, Card } from "../types.ts";

const EventForm = z.object({
  title: said(3, 120),
  about: said(0, 3000, { long: true }).default(""),
  place: said(2, 120),
  starts_at: moment,
  ends_at: moment,
  cover: id.nullable().default(null),
  tint: tint.default("coral"),
});
const NewEvent = EventForm.extend({ room: id.nullable().default(null) });

const event = async (sql: Sql, which: string) =>
  one(await sql<{ item: CampusEvent }>`select app.event(e) as item from events e where e.id = ${which}`).item;
export function campus(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/events",
    doing(
      "read",
      z.object({ when: z.enum(["coming", "past", "mine"]).default("coming"), room: id.optional() }),
      async ({ sql, input }) =>
        (
          await sql<{ item: CampusEvent }>`
          select app.event(e) as item from (
            select e.* from events e
            where ${
              input.when === "coming"
                ? part`e.ends_at > now() and e.off_at is null`
                : input.when === "past"
                  ? part`e.ends_at <= now() and e.off_at is null`
                  : part`e.host = app.me() or exists (select from guests g where g.event = e.id and g.person = app.me())`
            } ${input.room ? part`and e.room = ${input.room}` : part``}
            order by case when ${input.when === "coming"} then e.starts_at end, e.starts_at desc limit 60
          ) e`
        ).map((r) => r.item),
    ),
  );
  app.post(
    "/events",
    doing("meet", NewEvent, async (a) => {
      const { sql, input } = a;
      const { id: made } = one(
        await sql<{ id: string }>`
          insert into events (room, title, about, place, starts_at, ends_at, cover, tint)
          values (${input.room}, ${input.title}, ${input.about}, ${input.place}, ${input.starts_at}::timestamptz,
                  ${input.ends_at}::timestamptz, ${input.cover}, ${input.tint}) returning id`,
      );
      if (input.room) {
        const members = await sql<{ person: string }>`select person from members where room = ${input.room} and state = 'in'`;
        await tell(
          a,
          members.map((m) => m.person),
          "event-new",
          { event: made, room: input.room, words: input.title },
        );
      }
      return event(sql, made);
    }),
  );
  app.get(
    "/events/:id",
    doing("read", byId, ({ sql, input }) => event(sql, input.id)),
  );
  app.put(
    "/events/:id",
    doing("write", EventForm.extend({ id }), async ({ sql, input }) => {
      one(
        await sql`update events set title = ${input.title}, about = ${input.about}, place = ${input.place},
                    starts_at = ${input.starts_at}::timestamptz, ends_at = ${input.ends_at}::timestamptz,
                    cover = ${input.cover}, tint = ${input.tint}
                  where id = ${input.id} returning id`,
      );
      return event(sql, input.id);
    }),
  );
  app.delete(
    "/events/:id",
    doing("write", byId, async (a) => {
      const { sql, input } = a;
      const { title } = one(
        await sql<{ title: string }>`update events set off_at = now() where id = ${input.id} and off_at is null returning title`,
      );
      const guests = await sql<{ person: string }>`select person from guests where event = ${input.id}`;
      await tell(
        a,
        guests.map((g) => g.person),
        "event-off",
        { event: input.id, words: title },
      );
    }),
  );

  app.put(
    "/events/:id/me",
    doing("react", z.object({ id, state: z.enum(["going", "interested"]).default("going") }), async ({ sql, input }) => {
      await sql`insert into guests (event, state) values (${input.id}, ${input.state})
                on conflict (event, person) do update set state = excluded.state`;
      return event(sql, input.id);
    }),
  );
  app.delete(
    "/events/:id/me",
    doing("react", byId, async ({ sql, input }) => {
      await sql`delete from guests where event = ${input.id} and person = app.me()`;
      return event(sql, input.id);
    }),
  );
  app.get(
    "/events/:id/guests",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Card & { state: string } }>`
          select app.card(g.person) || jsonb_build_object('state', g.state) as item
          from guests g where g.event = ${input.id} and app.seen(g.person)
          order by g.state = 'going' desc, exists (select from follows f where f.follower = app.me() and f.followed = g.person) desc, g.at limit 1000`
      ).map((r) => r.item),
    ),
  );
}
