import type { Hono } from "hono";
import { z } from "zod";
import { part } from "../db.ts";
import { type Act, byId, type Doing, type Env, id, nothingMore, one, Refusal, said, tint } from "../kit.ts";
import { tell } from "../notify.ts";
import type { Member, Room } from "../types.ts";
import { pageOfPosts } from "./posts.ts";

const NewRoom = z.object({
  name: said(2, 80),
  about: said(0, 1200, { long: true }).default(""),
  kind: z.enum(["course", "club", "class", "project", "interest", "office"]),
  door: z.enum(["open", "ask", "hidden"]).default("open"),
  tint: tint.default("purple"),
  cover: id.nullable().default(null),
  only_leads: z.boolean().default(false),
});

const room = async (sql: Act<unknown>["sql"], which: string) =>
  one(await sql<{ item: Room }>`select app.room(r) as item from rooms r where r.id = ${which}`).item;

export function rooms(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/rooms",
    doing("read", nothingMore, async ({ sql }) => {
      const mine = await sql<{ item: Room }>`
        select app.room(r) as item from (
          select r.* from members m join rooms r on r.id = m.room
          where m.person = app.me() and m.state <> 'asked' order by m.state = 'invited' desc, r.last_at desc limit 200
        ) r`;
      const others = await sql<{ item: Room }>`
        select app.room(r) as item from (
          select r.* from rooms r
          where r.door <> 'hidden' and r.closed_at is null
            and not exists (select from members m where m.room = r.id and m.person = app.me() and m.state <> 'asked')
          order by (select count(*) from members m join follows f on f.followed = m.person and f.follower = app.me()
                    where m.room = r.id and m.state = 'in') desc,
                   r.members desc, r.last_at desc limit 40
        ) r`;
      return { mine: mine.map((r) => r.item), others: others.map((r) => r.item) };
    }),
  );
  app.post(
    "/rooms",
    doing("meet", NewRoom, async ({ sql, input, who }) => {
      const { id: made } = one(
        await sql<{ id: string }>`
          insert into rooms (name, about, kind, door, tint, cover, only_leads)
          values (${input.name}, ${input.about}, ${input.kind}, ${input.door}, ${input.tint}, ${input.cover}, ${input.only_leads})
          returning id`,
      );
      await sql`insert into members (room, person, part) values (${made}, ${who.id}, 'owner')`;
      return room(sql, made);
    }),
  );
  app.get(
    "/rooms/:id",
    doing("read", byId, ({ sql, input }) => room(sql, input.id)),
  );
  app.patch(
    "/rooms/:id",
    doing("write", NewRoom.omit({ kind: true }).extend({ id, closed: z.boolean().default(false) }), async ({ sql, input }) => {
      one(
        await sql`update rooms set name = ${input.name}, about = ${input.about}, door = ${input.door}, tint = ${input.tint},
                    cover = ${input.cover}, only_leads = ${input.only_leads}, closed_at = ${input.closed ? part`coalesce(closed_at, now())` : null}
                  where id = ${input.id} returning id`,
      );
      return room(sql, input.id);
    }),
  );
  app.delete(
    "/rooms/:id",
    doing("account", byId, async ({ sql, input }) => one(await sql`delete from rooms where id = ${input.id} returning id`)),
  );

  app.get(
    "/rooms/:id/posts",
    doing("read", z.object({ id, before: id.optional() }), async ({ sql, input }) => {
      const page = await pageOfPosts(sql, part`p.room = ${input.id}`, input.before);
      if (!input.before) await sql`update members set seen_at = now() where room = ${input.id} and person = app.me()`;
      return page;
    }),
  );
  app.get(
    "/rooms/:id/members",
    doing("read", byId, async ({ sql, input }) =>
      (
        await sql<{ item: Member }>`
          select app.card(m.person) || jsonb_build_object('part', m.part, 'state', m.state) as item
          from members m where m.room = ${input.id} and app.seen(m.person)
          order by m.state = 'asked' desc, m.part = 'owner' desc, m.part = 'lead' desc, m.at limit 1000`
      ).map((r) => r.item),
    ),
  );

  /** Walk in, knock, or accept an invitation, whichever the door asks for. */
  app.put(
    "/rooms/:id/me",
    doing("meet", byId, async (a) => {
      const { sql, input, who } = a;
      const found = await room(sql, input.id);
      if (found.closed) throw new Refusal(409, "closed");
      if (found.state === "invited") {
        await sql`update members set state = 'in' where room = ${input.id} and person = ${who.id}`;
      } else if (found.state === null) {
        const state = found.door === "open" ? "in" : "asked";
        await sql`insert into members (room, person, state) values (${input.id}, ${who.id}, ${state})`;
        if (state === "asked") {
          const leads = found.leads.map((l) => l.id);
          await tell(a, leads, "room-asked", { room: input.id, words: found.name });
        }
      }
      return room(sql, input.id);
    }),
  );
  app.delete(
    "/rooms/:id/me",
    doing("write", byId, async ({ sql, input }) => {
      const { part: mine } = one(
        await sql<{ part: string }>`select part from members where room = ${input.id} and person = app.me()`,
      );
      if (mine === "owner") throw new Refusal(409, "owner-stays");
      await sql`delete from members where room = ${input.id} and person = app.me()`;
    }),
  );
  app.post(
    "/rooms/:id/invite",
    doing("meet", z.object({ id, people: z.array(id).min(1).max(50) }), async (a) => {
      const { sql, input } = a;
      const { name } = await room(sql, input.id);
      const asked = await sql<{ person: string }>`
        insert into members (room, person, state)
        select ${input.id}::uuid, p, 'invited' from unnest(${input.people}::uuid[]) p on conflict do nothing returning person`;
      await tell(
        a,
        asked.map((r) => r.person),
        "room-invited",
        { room: input.id, words: name },
      );
    }),
  );
  /** For its leads: let someone in, give or take the keys, or show the door. */
  app.patch(
    "/rooms/:id/members/:person",
    doing(
      "write",
      z.object({ id, person: id, part: z.enum(["member", "lead"]).optional(), let_in: z.boolean().optional() }),
      async (a) => {
        const { sql, input } = a;
        if (input.let_in) {
          one(
            await sql`update members set state = 'in'
                    where room = ${input.id} and person = ${input.person} and state = 'asked' returning person`,
          );
          const { name } = await room(sql, input.id);
          await tell(a, [input.person], "room-in", { room: input.id, words: name });
        }
        if (input.part)
          one(
            await sql`update members set part = ${input.part} where room = ${input.id} and person = ${input.person} returning person`,
          );
      },
    ),
  );
  app.delete(
    "/rooms/:id/members/:person",
    doing("write", z.object({ id, person: id }), async ({ sql, input }) =>
      one(
        await sql`delete from members where room = ${input.id} and person = ${input.person} and part <> 'owner' returning person`,
      ),
    ),
  );
  app.put(
    "/rooms/:id/owner",
    doing(
      "account",
      z.object({ id, person: id }),
      async ({ sql, input }) => void (await sql`select app.hand_over(${input.id}, ${input.person})`),
    ),
  );
}
