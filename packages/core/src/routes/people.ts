import type { Hono } from "hono";
import { z } from "zod";
import { nothing, part } from "../db.ts";
import { byId, classYear, type Doing, type Env, id, link, nothingMore, one, Refusal, said, text } from "../kit.ts";
import { tell } from "../notify.ts";
import type { Card, Me, Person } from "../types.ts";
import { isProgram, isSchool, schoolOf } from "../university.ts";
import { pageOfPosts } from "./posts.ts";

const Place = z.object({
  school: z.string().refine(isSchool).nullable(),
  program: z.string().refine(isProgram).nullable(),
  class_of: classYear.nullable(),
});

/** A program belongs to one school, so the school follows from it. */
const settle = (p: z.output<typeof Place>) => ({ ...p, school: schoolOf(p.program) ?? p.school });

const Project = z.object({
  title: said(2, 100),
  about: said(0, 1200, { long: true }).default(""),
  link: link.nullable().default(null),
  picture: id.nullable().default(null),
  year: z.number().int().min(2000).max(2100),
  mates: z.array(id).max(12).default([]),
});

/** Whom one lets message, comment and mention. */
const Whom = z.enum(["everyone", "followed", "nobody"]);

export function people(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/me",
    doing(
      "read",
      nothingMore,
      async ({ sql }) =>
        one(
          await sql<{ me: Me }>`
          select app.card(p.id) || app.my_account() || jsonb_build_object(
            'school', p.school, 'headline', p.headline, 'about', p.about, 'skills', p.skills, 'links', p.links,
            'language', p.language, 'private', p.private, 'moderator', p.moderator, 'admin', p.admin, 'state', p.state) as me
          from people p where p.id = app.me()`,
        ).me,
    ),
  );
  app.post(
    "/me/settle",
    doing("account", Place.extend({ name: text(2, 80) }), async ({ sql, input, who }) => {
      if (who.role === "student" && (!input.program || !input.class_of)) throw new Refusal(400, "place-needed");
      const { school, program, class_of } = settle(input);
      await sql`select app.settle_in(${input.name}, ${school}, ${program}, ${class_of}::int)`;
    }),
  );
  app.patch(
    "/me",
    doing(
      "write",
      z
        .object({
          name: text(2, 80),
          headline: said(0, 120),
          about: said(0, 1200, { long: true }),
          skills: z.array(said(2, 40)).max(24),
          links: z.array(link).max(6),
          photo: id.nullable(),
          language: z.enum(["ar", "en"]),
          quiet: z.array(z.string().max(20)).max(30),
          private: z.boolean(),
          may_message: Whom,
          may_remark: Whom,
          may_mention: Whom,
          receipts: z.boolean(),
          unwelcome: z.array(text(2, 40)).max(60),
        })
        .partial()
        .extend({ place: Place.optional() }),
      async ({ sql, input }) => {
        if (input.photo && !one(await sql<{ mine: boolean }>`select app.my_picture(${input.photo}) as mine`).mine)
          throw new Refusal(403, "not-allowed");
        const place = input.place && settle(input.place);
        await sql`
          update people set
            name = coalesce(${input.name}, name), headline = coalesce(${input.headline}, headline),
            about = coalesce(${input.about}, about), skills = coalesce(${input.skills}::text[], skills),
            links = coalesce(${input.links}::text[], links), language = coalesce(${input.language}, language),
            private = coalesce(${input.private}, private), may_message = coalesce(${input.may_message}, may_message)
            ${input.quiet ? part`, quiet = ${input.quiet}::text[]` : nothing}
            ${input.may_remark ? part`, may_remark = ${input.may_remark}` : nothing}
            ${input.may_mention ? part`, may_mention = ${input.may_mention}` : nothing}
            ${input.receipts === undefined ? nothing : part`, receipts = ${input.receipts}`}
            ${input.unwelcome ? part`, unwelcome = ${input.unwelcome}::text[]` : nothing}
            ${input.photo === undefined ? nothing : part`, photo = ${input.photo}`}
            ${place ? part`, school = ${place.school}, program = ${place.program}, class_of = ${place.class_of}` : nothing}
          where id = app.me()`;
      },
    ),
  );

  app.get(
    "/people/suggested",
    doing("read", nothingMore, async ({ sql }) =>
      (await sql<{ card: Card }>`select app.card(id) as card from app.suggest_people(12)`).map((r) => r.card),
    ),
  );
  app.get(
    "/people/:id",
    doing("read", byId, async ({ sql, input }) =>
      one((await sql<{ p: Person | null }>`select app.person(${input.id}) as p`).flatMap((r) => r.p ?? [])),
    ),
  );
  app.get(
    "/people/:id/posts",
    doing("read", z.object({ id, before: id.optional(), only: z.enum(["pictures", "pinned"]).optional() }), ({ sql, input }) =>
      pageOfPosts(
        sql,
        input.only === "pinned"
          ? part`p.author = ${input.id} and p.pinned_at is not null`
          : part`p.author = ${input.id} and p.room is null
                   ${input.only === "pictures" ? part`and exists (select from post_pictures i where i.post = p.id)` : nothing}`,
        input.before,
        input.only === "pictures" ? 30 : undefined,
      ),
    ),
  );
  app.get(
    "/people/:id/:side",
    doing("read", z.object({ id, side: z.enum(["followers", "following"]) }), async ({ sql, input }) =>
      (
        await sql<{ card: Card }>`
          select app.card(p.id) as card from follows f
          join people p on p.id = ${input.side === "followers" ? part`f.follower` : part`f.followed`}
          where ${input.side === "followers" ? part`f.followed` : part`f.follower`} = ${input.id} and app.open_to_me(${input.id})
          order by f.at desc limit 300`
      ).map((r) => r.card),
    ),
  );
  app.put(
    "/people/:id/follow",
    doing("meet", byId, async (a) => {
      const { open } = one(await a.sql<{ open: boolean }>`select app.open_to_me(${a.input.id}) as open`);
      const made = open
        ? await a.sql`insert into follows (follower, followed) values (app.me(), ${a.input.id}) on conflict do nothing returning followed`
        : await a.sql`insert into follow_asks (asker, asked) values (app.me(), ${a.input.id}) on conflict do nothing returning asked`;
      if (made.length > 0) await tell(a, [a.input.id], open ? "follow" : "follow-ask");
      return { following: open, asked: !open };
    }),
  );
  app.delete(
    "/people/:id/follow",
    doing("react", byId, async ({ sql, input }) => {
      await sql`delete from follows where follower = app.me() and followed = ${input.id}`;
      await sql`delete from follow_asks where asker = app.me() and asked = ${input.id}`;
    }),
  );
  /** Those who are waiting at the door of a private account, and the answer to one of them. */
  app.get(
    "/me/follow-asks",
    doing("read", nothingMore, async ({ sql }) =>
      (
        await sql<{
          card: Card;
        }>`select app.card(asker) as card from follow_asks where asked = app.me() order by at desc limit 200`
      ).map((r) => r.card),
    ),
  );
  app.put(
    "/me/follow-asks/:id",
    doing("react", z.object({ id, yes: z.boolean() }), async (a) => {
      await a.sql`select app.answer_follow(${a.input.id}, ${a.input.yes})`;
      if (a.input.yes) await tell(a, [a.input.id], "follow-yes");
    }),
  );
  app.delete(
    "/me/followers/:id",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`delete from follows where follower = ${input.id} and followed = app.me()`),
    ),
  );
  app.put(
    "/people/:id/mute",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`insert into mutes (muted) values (${input.id}) on conflict do nothing`),
    ),
  );
  app.delete(
    "/people/:id/mute",
    doing("react", byId, async ({ sql, input }) => void (await sql`delete from mutes where muted = ${input.id}`)),
  );
  app.get(
    "/me/mutes",
    doing("read", nothingMore, async ({ sql }) =>
      (await sql<{ card: Card }>`select app.card(muted) as card from mutes where person = app.me()`).map((r) => r.card),
    ),
  );
  app.get(
    "/me/close",
    doing("read", nothingMore, async ({ sql }) =>
      (await sql<{ card: Card }>`select app.card(friend) as card from close_friends where person = app.me()`).map((r) => r.card),
    ),
  );
  app.put(
    "/people/:id/close",
    doing(
      "react",
      byId,
      async ({ sql, input }) => void (await sql`insert into close_friends (friend) values (${input.id}) on conflict do nothing`),
    ),
  );
  app.delete(
    "/people/:id/close",
    doing("react", byId, async ({ sql, input }) => void (await sql`delete from close_friends where friend = ${input.id}`)),
  );
  app.put(
    "/people/:id/block",
    doing(
      "write",
      byId,
      async ({ sql, input }) =>
        void (await sql`insert into blocks (blocker, blocked) values (app.me(), ${input.id}) on conflict do nothing`),
    ),
  );
  app.delete(
    "/people/:id/block",
    doing(
      "write",
      byId,
      async ({ sql, input }) => void (await sql`delete from blocks where blocker = app.me() and blocked = ${input.id}`),
    ),
  );
  app.get(
    "/me/blocks",
    doing("read", nothingMore, ({ sql }) => sql<{ id: string; name: string }>`select id, name from app.my_blocks()`),
  );

  app.post(
    "/people/:id/thanks",
    doing("write", z.object({ id, words: said(3, 240), skill: said(2, 40).nullable().default(null) }), async (a) => {
      const { sql, input, who } = a;
      await sql`insert into thanks (giver, taker, words, skill) values (${who.id}, ${input.id}, ${input.words}, ${input.skill})`;
      await tell(a, [input.id], "thanks", { words: input.words });
    }),
  );
  app.delete(
    "/thanks/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from thanks where id = ${input.id} returning id`)),
  );

  app.post(
    "/projects",
    doing("write", Project, async ({ sql, input, who }) => {
      if (input.picture && !one(await sql<{ mine: boolean }>`select app.my_picture(${input.picture}) as mine`).mine)
        throw new Refusal(403, "not-allowed");
      return one(
        await sql`insert into projects (owner, title, about, link, picture, year, mates)
                  values (${who.id}, ${input.title}, ${input.about}, ${input.link}, ${input.picture}, ${input.year}, ${input.mates}::uuid[])
                  returning id`,
      );
    }),
  );
  app.put(
    "/projects/:id",
    doing("write", Project.extend({ id }), async ({ sql, input }) =>
      one(
        await sql`update projects set title = ${input.title}, about = ${input.about}, link = ${input.link},
                    picture = ${input.picture}, year = ${input.year}, mates = ${input.mates}::uuid[]
                  where id = ${input.id} returning id`,
      ),
    ),
  );
  app.delete(
    "/projects/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from projects where id = ${input.id} returning id`)),
  );
}
