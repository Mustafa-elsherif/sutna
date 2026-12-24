import type { Hono } from "hono";
import { z } from "zod";
import { byId, type Doing, type Env, nothingMore, one, Refusal } from "../kit.ts";

export function account(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/me/sessions",
    doing(
      "read",
      nothingMore,
      ({ sql, c }) =>
        sql`select id, device, made_at, used_at, id = ${c.get("session")} as here from sessions where person = app.me() order by used_at desc`,
    ),
  );
  app.delete(
    "/me/sessions/:id",
    doing("write", byId, async ({ sql, input }) => one(await sql`delete from sessions where id = ${input.id} returning id`)),
  );
  app.get(
    "/me/everything",
    doing("account", nothingMore, async ({ sql, c }) => {
      c.header("content-disposition", 'attachment; filename="sutna.json"');
      return one(await sql<{ all: unknown }>`select app.take_out() as all`).all;
    }),
  );
  app.delete(
    "/me",
    doing("account", z.object({ sure: z.string() }), async ({ sql, input, host, after }) => {
      // Said in so many words, so that no slip of a thumb can do it.
      if (!["امسح حسابي", "delete my account"].includes(input.sure.trim())) throw new Refusal(400, "say-it");
      const pictures = await sql<{ id: string }>`select app.leave_sutna() as id`;
      after(() => host.pictures.drop(pictures.map((p) => p.id)));
    }),
  );
}
