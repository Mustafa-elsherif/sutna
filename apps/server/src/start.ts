import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { getRequestListener } from "@hono/node-server";
import { createSutna, daily, type Db, embedded, type Host, Limits, Live, migrate, Patience } from "@sutna/core";
import { seed } from "@sutna/core/demo";
import { entra } from "@sutna/core/entra";
import { Hono } from "hono";
import { sendNotification } from "web-push";
import type { Settings } from "./config.ts";
import { folder, withInvented } from "./pictures.ts";
import { warmUp } from "./decent.ts";
import { postgres } from "./postgres.ts";
import { HEADERS, site } from "./site.ts";

const CORE = new URL("../../../packages/core/migrations/", import.meta.url);
const DIST = new URL("../../web/dist", import.meta.url).pathname;
const INVENTED = new URL("../../web/public/demo", import.meta.url).pathname;
/** The pages of the phone apps, which come from inside the phone. */
const APPS = ["https://localhost", "capacitor://localhost"];

export type Log = (line: Record<string, unknown>) => void;
const toOutput: Log = (line) => console.log(JSON.stringify({ at: new Date().toISOString(), ...line }));

export async function start(s: Settings, log: Log = toOutput): Promise<{ server: Server; host: Host; stop(): Promise<void> }> {
  const live = new Live();
  let db: Db;
  if (s.DATABASE_URL) {
    const shared = postgres(s.DATABASE_URL, log);
    live.relay = await shared.relay((people, e) => live.hear(people, e));
    db = shared;
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const place = join(s.SUTNA_DATA, "postgres");
    mkdirSync(place, { recursive: true });
    db = embedded(await PGlite.create(place));
    log({ level: "warn", say: "No DATABASE_URL: the data is in a folder, for one process and a few people." });
  }
  const steps = await migrate(
    db,
    readdirSync(CORE).map((name) => ({ name, text: readFileSync(new URL(name, CORE), "utf8") })),
  );
  if (steps.length > 0) log({ level: "info", say: "migrated", steps });
  if (s.SUTNA_DEMO) {
    await seed(db, s.SUTNA_DEMO_LANGUAGE);
    log({ level: "warn", say: "SUTNA_DEMO: the people are invented, and anyone may come in as any of them." });
  }

  // The first picture should not wait for the model to be read.
  void warmUp().catch((e: unknown) => log({ level: "error", at: "decent", error: String(e) }));

  const vapid =
    s.SUTNA_PUSH_PUBLIC && s.SUTNA_PUSH_PRIVATE
      ? { subject: s.SUTNA_PUSH_CONTACT ?? s.SUTNA_ORIGIN, publicKey: s.SUTNA_PUSH_PUBLIC, privateKey: s.SUTNA_PUSH_PRIVATE }
      : null;
  const kept = folder(join(s.SUTNA_DATA, "pictures"));
  const host: Host = {
    db,
    live,
    origin: s.SUTNA_ORIGIN,
    apps: APPS,
    pictures: s.SUTNA_DEMO ? withInvented(kept, INVENTED) : kept,
    limits: new Limits(),
    patience: new Patience(),
    log,
    demo: s.SUTNA_DEMO,
    ...(s.SUTNA_TENANT && s.SUTNA_CLIENT && s.SUTNA_SECRET
      ? {
          directory: entra({
            tenant: s.SUTNA_TENANT,
            client: s.SUTNA_CLIENT,
            secret: s.SUTNA_SECRET,
            back: `${s.SUTNA_ORIGIN}/auth/back`,
            domains: s.SUTNA_DOMAINS,
            admins: s.SUTNA_ADMINS,
          }),
        }
      : {}),
    ...(vapid
      ? {
          pushKey: vapid.publicKey,
          push: async (to, note) => {
            try {
              await sendNotification(to, JSON.stringify(note), {
                vapidDetails: vapid,
                TTL: 86_400,
                urgency: "normal",
                timeout: 8000,
              });
              return "sent";
            } catch (e) {
              const { statusCode } = e as { statusCode?: number };
              if (statusCode === 404 || statusCode === 410) return "gone";
              throw e;
            }
          },
        }
      : {}),
  };

  const app = new Hono();
  app.use(async (c, next) => {
    await next();
    for (const [name, value] of Object.entries(HEADERS)) if (!c.res.headers.has(name)) c.res.headers.set(name, value);
  });
  app.get("/healthz", async (c) => {
    await db.tx((tx) => tx.query("select 1"));
    return c.text("well");
  });
  app.route("/", createSutna(host));
  site(app, DIST);

  /** Whose address it is: the socket's, unless a proxy that we run says whom it speaks for. */
  const addressOf = (forwarded: string | undefined, socket: string | undefined) => {
    const hops = (forwarded ?? "").split(",").map((h) => h.trim());
    return (s.SUTNA_PROXIES > 0 ? hops.at(-s.SUTNA_PROXIES) : undefined) || socket || "unknown";
  };
  const answer = getRequestListener((request) => app.fetch(request));
  const server = createServer({ requestTimeout: 60_000, headersTimeout: 15_000, keepAliveTimeout: 65_000 }, (req, res) => {
    const address = addressOf([req.headers["x-forwarded-for"]].flat().join(","), req.socket.remoteAddress);
    // The header is ours. One that came from outside is replaced and never believed.
    req.headers["x-real-ip"] = address;
    for (let i = req.rawHeaders.length - 2; i >= 0; i -= 2)
      if (req.rawHeaders[i]?.toLowerCase() === "x-real-ip") req.rawHeaders.splice(i, 2);
    req.rawHeaders.push("x-real-ip", address);
    void answer(req, res);
  });

  /** Half past three in the morning in Cairo, every day. */
  let next: NodeJS.Timeout;
  const wait = () => {
    const cairo = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const then = new Date(cairo);
    then.setHours(3, 30, 0, 0);
    if (then <= cairo) then.setDate(then.getDate() + 1);
    next = setTimeout(() => {
      daily(host)
        .then((did) => log({ level: "info", say: "the day's upkeep", ...did }))
        .catch((e: unknown) => log({ level: "error", at: "daily", error: String(e) }));
      wait();
    }, then.getTime() - cairo.getTime());
    next.unref();
  };
  wait();

  return {
    server,
    host,
    async stop() {
      clearTimeout(next);
      server.closeAllConnections();
      await new Promise<void>((done) => server.close(() => done()));
      await db.close();
    },
  };
}
