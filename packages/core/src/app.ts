import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import type { Host } from "./host.ts";
import { doing, type Env, Refusal, refusalOf } from "./kit.ts";
import { account } from "./routes/account.ts";
import { campus } from "./routes/campus.ts";
import { chats } from "./routes/chats.ts";
import { desk } from "./routes/desk.ts";
import { COOKIE, door, leave, whoHolds } from "./routes/door.ts";
import { officeHours } from "./routes/hours.ts";
import { memories } from "./routes/memories.ts";
import { notices } from "./routes/notices.ts";
import { people } from "./routes/people.ts";
import { pictures } from "./routes/pictures.ts";
import { posts } from "./routes/posts.ts";
import { rooms } from "./routes/rooms.ts";
import { search } from "./routes/search.ts";

/** What someone who has signed in but not yet said where they study may do. */
const BEFORE_SETTLING = new Set(["GET /api/me", "POST /api/me/settle", "DELETE /api/session", "DELETE /api/me"]);

/** The whole of Sutna behind one door: a request goes in, an answer comes out, wherever it runs. */
export function createSutna(host: Host): Hono<Env> {
  const app = new Hono<Env>();

  app.onError((e, c) => {
    const refusal = refusalOf(e);
    if (refusal) {
      if (refusal.wait) c.header("retry-after", String(refusal.wait));
      return c.json({ error: refusal.code, ...(refusal.wait ? { wait: refusal.wait } : {}) }, refusal.status);
    }
    // What went wrong is for the log. The one who asked learns only that it did.
    host.log({
      level: "error",
      at: `${c.req.method} ${new URL(c.req.url).pathname}`,
      error: e instanceof Error ? (e.stack ?? e.message) : String(e),
    });
    return c.json({ error: "broken" }, 500);
  });

  app.use("/api/*", async (c, next) => {
    if (host.inside) return next();
    const origin = c.req.header("origin");
    const theirs = origin !== undefined && origin !== host.origin;
    if (theirs && !host.apps?.includes(origin)) throw new Refusal(403, "wrong-door");
    if (theirs) {
      c.header("access-control-allow-origin", origin);
      c.header("vary", "origin");
      if (c.req.method === "OPTIONS") {
        c.header("access-control-allow-methods", "GET, POST, PUT, PATCH, DELETE");
        c.header("access-control-allow-headers", "authorization, content-type");
        c.header("access-control-max-age", "7200");
        return c.body(null, 204);
      }
    }
    // A cookie is sent by the browser on its own, so a change that comes with one must also come from
    // our page. A token is only ever sent by code that holds it.
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && !c.req.header("authorization") && origin !== host.origin) {
      throw new Refusal(403, "wrong-door");
    }
    c.header("cache-control", "no-store");
    await next();
  });
  app.use("/api/*", (c, next) =>
    c.req.path === "/api/pictures"
      ? next()
      : bodyLimit({ maxSize: 64 * 1024, onError: () => Promise.reject(new Refusal(413, "too-big")) })(c, next),
  );

  door(app as unknown as Hono, host);
  app.get("/api/session", async (c) => {
    const key = c.req.header("authorization")?.slice(7) ?? getCookie(c, COOKIE);
    const held = key ? await whoHolds(host, key) : null;
    return c.json({ here: held !== null, demo: host.demo === true });
  });

  app.use("/api/*", async (c, next) => {
    const key = c.req.header("authorization")?.slice(7) ?? getCookie(c, COOKIE);
    const held = key ? await whoHolds(host, key) : null;
    if (!held) throw new Refusal(401, "sign-in");
    if (held.who.state === "suspended" || held.who.state === "left") throw new Refusal(403, "suspended");
    if (held.who.state === "new" && !BEFORE_SETTLING.has(`${c.req.method} ${c.req.path}`)) throw new Refusal(403, "settle-first");
    c.set("who", held.who);
    c.set("session", held.session);
    await next();
  });

  app.delete("/api/session", (c) => leave(c, host));
  app.get("/api/live", (c) => {
    const me = c.get("who").id;
    const words = new TextEncoder();
    let stop = () => {};
    const stream = new ReadableStream({
      start(line) {
        const say = (s: string) => {
          try {
            line.enqueue(words.encode(s));
          } catch {
            stop();
          }
        };
        const off = host.live.listen(me, (e) => say(`data: ${JSON.stringify(e)}\n\n`));
        const beat = setInterval(() => say(": still here\n\n"), 25_000);
        stop = () => {
          clearInterval(beat);
          off();
        };
        say(": hello\n\n");
      },
      cancel: () => stop(),
    });
    c.req.raw.signal?.addEventListener("abort", () => stop());
    return c.body(stream, 200, { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" });
  });

  const api = new Hono<Env>();
  const does = doing(host);
  account(api, does);
  people(api, does);
  posts(api, does);
  rooms(api, does);
  campus(api, does);
  officeHours(api, does);
  memories(api, does);
  chats(api, does);
  notices(api, does);
  search(api, does);
  desk(api, does);
  pictures(api, host);
  app.route("/api", api);
  app.all("/api/*", () => {
    throw new Refusal(404, "not-there");
  });
  return app;
}
