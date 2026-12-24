import type { Hono } from "hono";
import { z } from "zod";
import { type Doing, type Env, id, text } from "../kit.ts";
import type { CampusEvent, Card, Post, RoomCard } from "../types.ts";
import { part } from "../db.ts";
import { pageOfPosts } from "./posts.ts";

export interface Found {
  people: Card[];
  rooms: RoomCard[];
  events: CampusEvent[];
  posts: Post[];
  next: string | null;
}

export function search(app: Hono<Env>, doing: Doing): void {
  app.get(
    "/search",
    doing(
      "read",
      z.object({ q: text(1, 80), only: z.enum(["people", "rooms", "events", "posts"]).optional(), before: id.optional() }),
      async ({ sql, input }): Promise<Found> => {
        const { q, only } = input;
        const wants = (kind: typeof only) => !only || only === kind;
        const people = wants("people")
          ? await sql<{ item: Card }>`select app.card(id) as item from app.find_people(${q}, ${only ? 40 : 6}) id`
          : [];
        const rooms = wants("rooms")
          ? await sql<{ item: RoomCard }>`
              select app.room_card(r) as item from rooms r
              where r.closed_at is null and to_tsvector('simple', app.light(r.name || ' ' || r.about)) @@ app.query(${q})
              order by r.official desc, r.members desc limit ${only ? 40 : 5}`
          : [];
        const events = wants("events")
          ? await sql<{ item: CampusEvent }>`
              select app.event(e) as item from events e
              where e.off_at is null and to_tsvector('simple', app.light(e.title || ' ' || e.place || ' ' || e.about)) @@ app.query(${q})
              order by e.ends_at > now() desc, abs(extract(epoch from e.starts_at - now())) limit ${only ? 40 : 4}`
          : [];
        const posts = wants("posts")
          ? await pageOfPosts(
              sql,
              part`p.id in (select id from app.find_posts(${q}, ${input.before}::uuid) id)`,
              input.before,
              only ? 15 : 6,
            )
          : { items: [], next: null };
        return {
          people: people.map((r) => r.item),
          rooms: rooms.map((r) => r.item),
          events: events.map((r) => r.item),
          posts: posts.items,
          next: posts.next,
        };
      },
    ),
  );
}
