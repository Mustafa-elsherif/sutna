import type { Context, Hono } from "hono";
import { z } from "zod";
import { asPerson } from "../db.ts";
import type { Host, PictureSize } from "../host.ts";
import { type Env, id, one, Refusal, text } from "../kit.ts";
import type { Picture } from "../types.ts";

const LARGEST = 15 * 1024 * 1024;

export function pictures(app: Hono<Env>, host: Host): void {
  app.post("/pictures", async (c) => {
    const who = c.get("who");
    const wait = host.limits.take(who.id, "picture");
    if (wait) throw new Refusal(429, "slow-down", wait);
    if (Number(c.req.header("content-length") ?? 0) > LARGEST) throw new Refusal(413, "too-big");
    const words = z.object({ words: text(0, 300).default("") }).parse(c.req.query()).words;
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length > LARGEST) throw new Refusal(413, "too-big");
    const made = await host.pictures.make(bytes).catch((e: unknown) => {
      // Why a picture was not taken is worth saying: the person can send another one.
      const said = e instanceof Error ? e.message : "";
      if (said.includes("explicit")) throw new Refusal(400, "manners-picture");
      if (said.includes("moving")) throw new Refusal(400, "no-moving-pictures");
      if (said.includes("stickers")) throw new Refusal(400, "no-stickers");
      if (said.includes("too small")) throw new Refusal(400, "picture-too-small");
      throw new Refusal(400, "not-a-picture");
    });
    const kept = await asPerson(host.db, who, async (sql) => {
      const { id: which } = one(
        await sql<{ id: string }>`
          insert into pictures (owner, width, height, tint, words, bytes)
          values (${who.id}, ${made.width}, ${made.height}, ${made.tint}, ${words}, ${made.large.length + made.small.length}) returning id`,
      );
      await host.pictures.put(which, made);
      return one(await sql<{ item: Picture }>`select app.picture(${which}) as item`).item;
    });
    return c.json(kept);
  });

  app.get("/pictures/:id/:size", (c) => show(host, c));
}

export async function show(host: Host, c: Context): Promise<Response> {
  const which = id.safeParse(c.req.param("id"));
  const size = c.req.param("size");
  if (!which.success || (size !== "large" && size !== "small")) throw new Refusal(404, "not-there");
  const found = await host.pictures.get(which.data, size satisfies PictureSize);
  if (!found) throw new Refusal(404, "not-there");
  return c.body(found.body as ReadableStream, 200, {
    "content-type": found.type,
    // The picture behind an id never changes, and only the one who asked may keep a copy.
    "cache-control": "private, max-age=31536000, immutable",
    "content-disposition": "inline",
  });
}
