import type { Hono } from "hono";
import { z } from "zod";
import { part, type Sql } from "../db.ts";
import { byId, type Doing, type Env, id, moment, one, Refusal, said, tint } from "../kit.ts";
import { tell } from "../notify.ts";
import type { CampusEvent, Card, Ride } from "../types.ts";

const EventForm = z.object({
  title: said(3, 120),
  about: said(0, 3000, { long: true }).default(""),
  place: said(2, 120),
  starts_at: moment,
  ends_at: moment,
  seats: z.number().int().min(1).max(5000).nullable().default(null),
  cover: id.nullable().default(null),
  tint: tint.default("coral"),
});
const NewEvent = EventForm.extend({ room: id.nullable().default(null) });

const NewRide = z.object({
  way: z.enum(["to", "from"]),
  area: said(2, 60),
  spot: said(0, 120).default(""),
  leaves_at: moment,
  seats: z.number().int().min(1).max(14),
  for_women: z.boolean().default(false),
  words: said(0, 300).default(""),
});

const event = async (sql: Sql, which: string) =>
  one(await sql<{ item: CampusEvent }>`select app.event(e) as item from events e where e.id = ${which}`).item;
const ride = async (sql: Sql, which: string) => {
  const { item } = one(await sql<{ item: Ride | null }>`select app.ride(${which}) as item`);
  if (!item) throw new Refusal(404, "not-there");
  return item;
};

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
          insert into events (room, title, about, place, starts_at, ends_at, seats, cover, tint)
          values (${input.room}, ${input.title}, ${input.about}, ${input.place}, ${input.starts_at}::timestamptz,
                  ${input.ends_at}::timestamptz, ${input.seats}, ${input.cover}, ${input.tint}) returning id`,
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
                    seats = ${input.seats}, cover = ${input.cover}, tint = ${input.tint}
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
    doing("react", z.object({ id, state: z.enum(["going", "maybe"]).default("going") }), async ({ sql, input }) => {
      await sql`select app.join_event(${input.id}, ${input.state})`;
      return event(sql, input.id);
    }),
  );
  app.delete(
    "/events/:id/me",
    doing("react", byId, async (a) => {
      const { sql, input } = a;
      const waiting = await sql<{ person: string }>`select person from guests where event = ${input.id} and state = 'waiting'`;
      await sql`delete from guests where event = ${input.id} and person = app.me()`;
      if (waiting.length > 0) {
        const now = await sql<{ person: string }>`
          select person from guests where event = ${input.id} and state = 'going' and person = any(${waiting.map((w) => w.person)}::uuid[])`;
        const { title } = one(await sql<{ title: string }>`select title from events where id = ${input.id}`);
        await tell(
          a,
          now.map((n) => n.person),
          "event-in",
          { event: input.id, words: title, nameless: true },
        );
      }
      return event(sql, input.id);
    }),
  );
  /** What the guest's phone shows at the door. */
  app.get(
    "/events/:id/pass",
    doing("read", byId, async ({ sql, input }) =>
      one(await sql<{ pass: string | null }>`select app.my_pass(${input.id}) as pass`),
    ),
  );
  app.post(
    "/events/:id/check-in",
    doing("message", z.object({ id, pass: id }), async ({ sql, input }) => {
      const { who } = one(await sql<{ who: string | null }>`select app.check_in(${input.id}, ${input.pass}) as who`);
      if (!who) throw new Refusal(409, "not-on-the-list");
      return one(await sql<{ card: Card }>`select app.card(${who}) as card`).card;
    }),
  );
  app.get(
    "/events/:id/guests",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Card & { state: string; came: boolean } }>`
          select app.card(g.person) || jsonb_build_object('state', g.state, 'came', g.came_at is not null) as item
          from guests g where g.event = ${input.id} and app.seen(g.person)
          order by g.state = 'going' desc, g.state = 'waiting' desc, g.at limit 1000`
      ).map((r) => r.item),
    ),
  );

  app.get(
    "/rides",
    doing(
      "read",
      z.object({ way: z.enum(["to", "from"]).optional(), mine: z.stringbool().default(false) }),
      async ({ sql, input }) =>
        (
          await sql<{ item: Ride }>`
          select app.ride(r.id) as item from (
            select r.id, r.leaves_at from rides r
            where ${
              input.mine
                ? part`r.leaves_at > now() - interval '12 hours'
                       and (r.driver = app.me() or exists (select from riders m where m.ride = r.id and m.person = app.me()))`
                : part`r.leaves_at > now() and r.off_at is null`
            } ${input.way ? part`and r.way = ${input.way}` : part``}
            order by r.leaves_at limit 80
          ) r order by r.leaves_at`
        ).map((r) => r.item),
    ),
  );
  app.post(
    "/rides",
    doing("meet", NewRide, async ({ sql, input }) => {
      if (Date.parse(input.leaves_at) < Date.now()) throw new Refusal(400, "already-left");
      const { id: made } = one(
        await sql<{ id: string }>`
          insert into rides (way, area, spot, leaves_at, seats, for_women, words)
          values (${input.way}, ${input.area}, ${input.spot}, ${input.leaves_at}::timestamptz, ${input.seats}, ${input.for_women}, ${input.words})
          returning id`,
      );
      return ride(sql, made);
    }),
  );
  app.delete(
    "/rides/:id",
    doing("write", byId, async (a) => {
      const { sql, input } = a;
      const riders = await sql<{ person: string }>`select person from riders where ride = ${input.id} and state <> 'no'`;
      const { area } = one(
        await sql<{ area: string }>`update rides set off_at = now() where id = ${input.id} and off_at is null returning area`,
      );
      await tell(
        a,
        riders.map((r) => r.person),
        "ride-off",
        { ride: input.id, words: area },
      );
    }),
  );
  app.put(
    "/rides/:id/me",
    doing("meet", z.object({ id, words: said(0, 200).default("") }), async (a) => {
      const { sql, input } = a;
      await sql`insert into riders (ride, words) values (${input.id}, ${input.words})`;
      const found = await ride(sql, input.id);
      await tell(a, [found.driver.id], "ride-asked", { ride: input.id, words: found.area });
      return found;
    }),
  );
  app.delete(
    "/rides/:id/me",
    doing("write", byId, async ({ sql, input }) => {
      one(await sql`delete from riders where ride = ${input.id} and person = app.me() returning ride`);
      return ride(sql, input.id);
    }),
  );
  app.put(
    "/rides/:id/riders/:person",
    doing("write", z.object({ id, person: id, yes: z.boolean() }), async (a) => {
      const { sql, input } = a;
      await sql`select app.answer_rider(${input.id}, ${input.person}, ${input.yes})`;
      const found = await ride(sql, input.id);
      await tell(a, [input.person], input.yes ? "ride-in" : "ride-no", {
        ride: input.id,
        words: found.area,
        nameless: !input.yes,
      });
      return found;
    }),
  );
}
