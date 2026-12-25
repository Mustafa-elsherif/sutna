import type { Hono } from "hono";
import { z } from "zod";
import { type Act, byId, type Doing, type Env, id, nothingMore, one, Refusal, said, text } from "../kit.ts";
import type { Card, Report, Watched } from "../types.ts";

const Role = z.enum(["student", "assistant", "professor", "staff", "graduate"]);

/** What moderators and administrators do. The database checks again who they are, and writes each
 * thing down in the book. */
export function desk(app: Hono<Env>, doing: Doing): void {
  const moderating = (a: Act<unknown>) => {
    if (!a.who.moderator && !a.who.admin) throw new Refusal(403, "not-allowed");
  };

  app.post(
    "/reports",
    doing(
      "report",
      z.object({
        kind: z.enum(["post", "remark", "person", "message", "event", "ride", "room", "moment", "letter"]),
        target: id,
        reason: z.enum(["harassment", "hate", "sexual", "violence", "self-harm", "privacy", "spam", "false", "other"]),
        words: said(0, 1000, { long: true, contact: true }).default(""),
      }),
      async (a) => {
        const { sql, input, host } = a;
        // Reporting the same thing twice is one report, and the person need not be told off for it.
        const before =
          await sql`select id from reports where reporter = app.me() and target = ${input.target} and state = 'open'`;
        if (before.length > 0) return;
        await sql`insert into reports (kind, target, reason, words) values (${input.kind}, ${input.target}, ${input.reason}, ${input.words})`;
        const judges = await sql<{ id: string }>`select id from people where moderator or admin`;
        a.after(() =>
          host.live.tell(
            judges.map((j) => j.id),
            { kind: "counts" },
          ),
        );
      },
    ),
  );

  app.get(
    "/desk",
    doing("read", nothingMore, async (a) => {
      moderating(a);
      const { sql } = a;
      const reports = await sql<Report>`
        select r.target, (array_agg(r.id order by r.id))[1] as id, uuid_extract_timestamp((array_agg(r.id order by r.id))[1]) as at, r.kind,
               (array_agg(r.reason order by r.id))[1] as reason, string_agg(nullif(r.words, ''), E'\n') as words, max(r.copy) as copy, count(*)::int as count,
               coalesce((select p.hidden from posts p where p.id = r.target), (select m.hidden from remarks m where m.id = r.target), false) as hidden,
               coalesce((select p.held_at from posts p where p.id = r.target), (select m.held_at from remarks m where m.id = r.target)) is not null as held,
               (select jsonb_build_object('asked_by', app.card(o.asked_by), 'reason', o.reason, 'opened', o.agreed_by is not null, 'by_me', o.asked_by = app.me())
                from openings o where o.item = r.target) as opening
        from reports r where r.state = 'open' group by r.target, r.kind order by count(*) desc, 3 limit 200`;
      const { numbers } = one(await sql<{ numbers: unknown }>`select app.numbers() as numbers`);
      return { reports, numbers };
    }),
  );
  app.get(
    "/desk/book",
    doing("read", nothingMore, async (a) => {
      moderating(a);
      const lines = await a.sql`
        select n::int, at, app.card(actor) as actor, action, target, words from book order by n desc limit 200`;
      const { broken } = one(await a.sql<{ broken: number | null }>`select app.broken_line()::int as broken`);
      const [last] = await a.sql<{
        mark: string;
      }>`select left(encode(hash, 'hex'), 16) as mark from book order by n desc limit 1`;
      return { lines, broken, mark: last?.mark ?? null };
    }),
  );
  app.put(
    "/desk/reports/:id",
    doing("write", z.object({ id, remove: z.boolean(), why: text(3, 300) }), async ({ sql, input }) => {
      await sql`select app.judge(${input.id}, ${input.remove}, ${input.why})`;
    }),
  );
  app.post(
    "/desk/openings",
    doing(
      "write",
      z.object({ item: id, why: text(10, 1000) }),
      async ({ sql, input }) => void (await sql`select app.ask_opening(${input.item}, ${input.why})`),
    ),
  );
  app.put(
    "/desk/openings/:id",
    doing("write", byId, async ({ sql, input }) => {
      const { who } = one(await sql<{ who: string | null }>`select app.open_hidden(${input.id}) as who`);
      return one(await sql<{ card: Card | null }>`select app.card(${who}::uuid) as card`);
    }),
  );
  app.get(
    "/desk/people",
    doing("read", z.object({ q: text(0, 80).default(""), only: z.string().max(20).default("all") }), async (a) => {
      moderating(a);
      return a.sql<Watched>`select * from app.members_list(${a.input.q}, ${a.input.only})`;
    }),
  );
  app.put(
    "/desk/people/:id",
    doing(
      "write",
      z.object({
        id,
        back: text(3, 300).optional(),
        restrict: z.object({ days: z.number().int().min(0).max(30), why: text(3, 300) }).optional(),
        suspend: text(3, 300).optional(),
        moderator: z.boolean().optional(),
        role: Role.optional(),
      }),
      async ({ sql, input }) => {
        if (input.restrict) await sql`select app.restrict(${input.id}, ${input.restrict.days}, ${input.restrict.why})`;
        if (input.suspend) await sql`select app.suspend(${input.id}, ${input.suspend})`;
        if (input.back) await sql`select app.let_back(${input.id}, ${input.back})`;
        if (input.moderator !== undefined) await sql`select app.make_moderator(${input.id}, ${input.moderator})`;
        if (input.role) await sql`select app.set_role(${input.id}, ${input.role}::app.role)`;
      },
    ),
  );
  app.put(
    "/desk/rooms/:id",
    doing(
      "write",
      z.object({ id, official: z.boolean() }),
      async ({ sql, input }) => void (await sql`select app.make_official(${input.id}, ${input.official})`),
    ),
  );
}
