import type { Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { asOwner, type Sql, type Who } from "../db.ts";
import type { Host, Vouched } from "../host.ts";
import { inventedPicture } from "../invented.ts";
import { challengeOf, hash, same, token } from "../keys.ts";
import { type Env, id, one, Refusal } from "../kit.ts";
import type { Card } from "../types.ts";
import { guessClass } from "../university.ts";
import { show } from "./pictures.ts";

export const COOKIE = "__Host-sutna";
const ON_THE_WAY = "__Host-sutna-way";
const DAYS = 90;

const deviceOf = (agent: string): string => {
  const system = /iPhone|iPad/.test(agent)
    ? "iPhone"
    : /Android/.test(agent)
      ? "Android"
      : /Windows/.test(agent)
        ? "Windows"
        : /Mac OS/.test(agent)
          ? "Mac"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  const browser = /SutnaApp/.test(agent)
    ? "Sutna"
    : /Edg\//.test(agent)
      ? "Edge"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Chrome\//.test(agent)
          ? "Chrome"
          : /Safari\//.test(agent)
            ? "Safari"
            : "";
  return [browser, system].filter(Boolean).join(" · ") || "?";
};

export async function openSession(sql: Sql, person: string, agent: string): Promise<string> {
  const key = token();
  await sql`insert into sessions (person, token_hash, device, ends_at)
            values (${person}, ${await hash(key)}, ${deviceOf(agent)}, now() + make_interval(days => ${DAYS}))`;
  return key;
}

const keepIn = (c: Context, key: string) =>
  setCookie(c, COOKIE, key, { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: DAYS * 86_400 });

/** The person behind a token, or null. The token is used up slowly: each visit puts its end off. */
export async function whoHolds(host: Host, key: string): Promise<{ who: Who; session: string } | null> {
  const mark = await hash(key);
  return asOwner(host.db, async (sql) => {
    const [row] = await sql<Who & { session: string; stale: boolean }>`
      select p.id, p.role, p.school, p.program, p.class_of, p.state, p.language, p.moderator, p.admin,
             greatest(0, ceil(extract(epoch from p.restricted_until - now())))::int as restricted,
             s.id as session, s.used_at < now() - interval '1 hour' or p.seen_at is null as stale
      from sessions s join people p on p.id = s.person where s.token_hash = ${mark} and s.ends_at > now()`;
    if (!row) return null;
    const { session, stale, ...who } = row;
    if (stale) {
      await sql`update sessions set used_at = now(), ends_at = now() + make_interval(days => ${DAYS}) where id = ${session}`;
      await sql`update people set seen_at = now() where id = ${who.id}`;
    }
    return { who, session };
  });
}

/** The directory's word is final about who someone is. What they say about themselves is theirs. */
export async function welcome(sql: Sql, v: Vouched): Promise<string> {
  const [known] = await sql<{ id: string }>`
    update people set subject = ${v.subject}, email = ${v.email}, listed_as = ${v.name}, role = ${v.role}::app.role, admin = ${v.admin}
    where subject = ${v.subject} or (subject is null and email = ${v.email}) returning id`;
  if (known) return known.id;
  // The same address under another id is another person: addresses are given out again. Whoever had
  // it has left the university, and the newcomer does not inherit their page.
  await sql`update people set state = 'left', email = id || '@left' where email = ${v.email}`;
  const { id: made } = one(
    await sql<{ id: string }>`
      insert into people (subject, email, name, listed_as, role, class_of, admin)
      values (${v.subject}, ${v.email}, ${v.name}, ${v.name}, ${v.role}::app.role,
              ${v.role === "student" ? guessClass(v.email) : null}, ${v.admin}) returning id`,
  );
  return made;
}

/** Only a path of ours: never another site, however it is written. */
const pathOnly = (back: string | undefined): string =>
  back && /^\/(?![/\\])[^\s\\]*$/.test(back) && !back.startsWith("/auth") ? back : "/";

export function door(app: Hono, host: Host): void {
  const { directory } = host;
  const knock = (c: Context) => {
    const wait = host.limits.take(c.req.header("x-real-ip") ?? "everyone", "door");
    if (wait) throw new Refusal(429, "slow-down", wait);
  };

  if (directory) {
    app.get("/auth/start", async (c) => {
      knock(c);
      const challenge = z
        .string()
        .regex(/^[\w-]{43}$/)
        .optional()
        .safeParse(c.req.query("challenge"));
      if (!challenge.success) throw new Refusal(400, "not-understood");
      const [state, nonce, verifier] = [token(), token(), token(48)];
      await asOwner(
        host.db,
        async (sql) => sql`
          insert into arrivals (state_hash, verifier, nonce, challenge, back_to, ends_at)
          values (${await hash(state)}, ${verifier}, ${nonce}, ${challenge.data}, ${pathOnly(c.req.query("back"))}, now() + interval '10 minutes')`,
      );
      // The answer must come back to the same browser that asked.
      setCookie(c, ON_THE_WAY, state, { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: 600 });
      return c.redirect(directory.door({ state, nonce, challenge: await challengeOf(verifier) }));
    });

    app.get("/auth/back", async (c) => {
      const state = c.req.query("state") ?? "";
      const code = c.req.query("code") ?? "";
      const asked = getCookie(c, ON_THE_WAY) ?? "";
      deleteCookie(c, ON_THE_WAY, { path: "/", secure: true });
      if (!state || !code || !same(state, asked)) return c.redirect("/?door=again");
      const [arrival] = await asOwner(
        host.db,
        async (sql) => sql<{ verifier: string; nonce: string; challenge: string | null; back_to: string }>`
          delete from arrivals where state_hash = ${await hash(state)} and ends_at > now() and person is null
          returning verifier, nonce, challenge, back_to`,
      );
      if (!arrival) return c.redirect("/?door=again");
      let vouched: Vouched;
      try {
        vouched = await directory.vouch({ code, verifier: arrival.verifier, nonce: arrival.nonce });
      } catch (e) {
        host.log({ level: "warn", at: "door", error: String(e) });
        return c.redirect(e instanceof Refusal ? `/?door=${e.code}` : "/?door=again");
      }
      if (arrival.challenge) {
        // A phone app asked. It gets a code that is worth nothing without the secret it kept.
        const pickup = token();
        await asOwner(host.db, async (sql) => {
          const person = await welcome(sql, vouched);
          await sql`insert into arrivals (state_hash, verifier, nonce, challenge, person, ends_at)
                    values (${await hash(pickup)}, '', '', ${arrival.challenge}, ${person}, now() + interval '2 minutes')`;
        });
        return c.redirect(`sutna://auth?code=${pickup}`);
      }
      keepIn(
        c,
        await asOwner(host.db, async (sql) => openSession(sql, await welcome(sql, vouched), c.req.header("user-agent") ?? "")),
      );
      return c.redirect(arrival.back_to);
    });

    app.post("/api/session/collect", async (c) => {
      knock(c);
      const { code, verifier } = z
        .object({ code: z.string().max(100), verifier: z.string().min(43).max(128) })
        .parse(await c.req.json());
      const key = await asOwner(host.db, async (sql) => {
        const [arrival] = await sql<{ challenge: string; person: string }>`
          delete from arrivals where state_hash = ${await hash(code)} and ends_at > now() and person is not null returning challenge, person`;
        if (!arrival || !same(arrival.challenge, await challengeOf(verifier))) return null;
        return openSession(sql, arrival.person, `SutnaApp ${c.req.header("user-agent") ?? ""}`);
      });
      if (!key) throw new Refusal(401, "door-again");
      return c.json({ token: key });
    });
  }

  if (host.demo) {
    app.get("/api/session/cast", async (c) => {
      const cast = await asOwner(
        host.db,
        (sql) => sql<Card & { headline: string }>`
          select id, name, role, program, class_of, photo, headline from people where state = 'active' and headline <> '' order by id limit 60`,
      );
      return c.json(cast);
    });
    // The faces on the door are seen before anyone has come in. No other picture is.
    app.get("/api/pictures/:id/:size", (c, next) => (inventedPicture(c.req.param("id")) ? show(host, c) : next()));
    app.post("/api/session/demo", async (c) => {
      const { person } = z.object({ person: id }).parse(await c.req.json());
      const key = await asOwner(host.db, async (sql) => {
        one(await sql`select id from people where id = ${person}`);
        return openSession(sql, person, c.req.header("user-agent") ?? "");
      });
      keepIn(c, key);
      return c.json({ token: key });
    });
  }
}

export async function leave(c: Context<Env>, host: Host): Promise<Response> {
  await asOwner(host.db, (sql) => sql`delete from sessions where id = ${c.get("session")}`);
  deleteCookie(c, COOKIE, { path: "/", secure: true });
  // The next one at a shared computer does not find the pictures that were looked at.
  c.header("clear-site-data", '"cache"');
  return c.json({});
}
