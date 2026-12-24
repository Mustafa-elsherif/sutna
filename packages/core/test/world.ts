import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  asOwner,
  asPerson,
  createSutna,
  type Db,
  embedded,
  type Host,
  Limits,
  Live,
  Patience,
  type MadePicture,
  migrate,
  openSession,
  type Sql,
  type Who,
} from "../src/index.ts";

const folder = new URL("../migrations/", import.meta.url);
export const steps = readdirSync(folder).map((name) => ({ name, text: readFileSync(new URL(name, folder), "utf8") }));

const ORIGIN = "https://sutna.test";

/** A new and empty database: inside this process, or on the server that TEST_DATABASE_URL names. */
export async function emptyDatabase(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return embedded(await PGlite.create());
  const { postgres } = await import("../../../apps/server/src/postgres.ts");
  const name = `sutna_test_${crypto.randomUUID().replaceAll("-", "")}`;
  const { default: pg } = await import("pg");
  const line = new pg.Client({ connectionString: url });
  await line.connect();
  await line.query(`create database ${name}`);
  await line.end();
  const to = new URL(url);
  to.pathname = `/${name}`;
  return postgres(to.href, console.log);
}

/** A small university for a test, with a real Postgres under it. */
export async function world(over: Partial<Host> = {}) {
  const db: Db = over.db ?? (await emptyDatabase());
  await migrate(db, steps);
  const files = new Map<string, MadePicture>();
  const log: Record<string, unknown>[] = [];
  let clock = Date.now();
  const host: Host = {
    db,
    origin: ORIGIN,
    live: new Live(),
    limits: new Limits(() => clock),
    patience: new Patience(() => clock),
    log: (line) => log.push(line),
    pictures: {
      make: async (bytes) => {
        if (bytes[0] !== 1) throw new Error("not a picture");
        return { width: 1200, height: 800, tint: "#aabbcc", large: bytes, small: bytes };
      },
      put: async (id, made) => void files.set(id, made),
      get: async (id, size) => {
        const found = files.get(id);
        return found ? { body: found[size], type: "image/webp" } : null;
      },
      drop: async (ids) => ids.forEach((id) => files.delete(id)),
    },
    ...over,
  };
  const app = createSutna(host);
  let n = 0;

  const ask = async (key: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    clock += 30_000;
    const answer = await app.request(`${ORIGIN}${path}`, {
      method,
      headers: {
        origin: ORIGIN,
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...(body === undefined || body instanceof Uint8Array ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined || body instanceof Uint8Array ? (body as BodyInit | undefined) : JSON.stringify(body),
    });
    const text = await answer.text();
    return {
      status: answer.status,
      body: text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text,
      headers: answer.headers,
    };
  };

  /** Someone at the university, and what they do. A call that is refused is an error, unless it is
   * made with `try`. */
  const person = async (name: string, more: Partial<Who> & { email?: string } = {}) => {
    const nth = (n += 1);
    const role = more.role ?? "student";
    const [row] = await asOwner(
      db,
      (sql) => sql<Who>`
        insert into people (email, name, role, school, program, class_of, state, moderator, admin)
        values (${more.email ?? `p${nth}@sut.edu.eg`}, ${name}, ${role}::app.role, ${more.school ?? "engineering"}, ${more.program ?? "ai-data"},
                ${more.class_of === undefined ? 2028 : more.class_of}, ${more.state ?? "active"}, ${more.moderator ?? false}, ${more.admin ?? false})
        returning id, role, school, program, class_of, state, language, moderator, admin`,
    );
    const who = row as Who;
    const key = await asOwner(db, (sql) => openSession(sql, who.id, "test"));
    const must = async (method: string, path: string, body?: unknown) => {
      const answer = await ask(key, method, `/api${path}`, body);
      if (answer.status !== 200)
        throw new Error(
          `${name}: ${method} ${path} → ${answer.status} ${JSON.stringify(answer.body)} ${answer.status === 500 ? JSON.stringify(log.at(-1)) : ""}`,
        );
      return answer.body;
    };
    return {
      ...who,
      name,
      key,
      get: (path: string) => must("GET", path),
      post: (path: string, body?: unknown) => must("POST", path, body),
      put: (path: string, body?: unknown) => must("PUT", path, body),
      patch: (path: string, body?: unknown) => must("PATCH", path, body),
      del: (path: string, body?: unknown) => must("DELETE", path, body),
      try: (method: string, path: string, body?: unknown) => ask(key, method, `/api${path}`, body),
      picture: async () => (await must("POST", "/pictures?words=a", new Uint8Array([1, nth]))) as { id: string },
      /** Straight to the database as this person, past everything above it. */
      sql: <T>(work: (sql: Sql) => Promise<T>) => asPerson(db, who, work),
    };
  };
  return {
    db,
    host,
    app,
    ask,
    person,
    log,
    files,
    owner: <T>(work: (sql: Sql) => Promise<T>) => asOwner(db, work),
    wait: (ms: number) => (clock += ms),
  };
}
export type World = Awaited<ReturnType<typeof world>>;
export type Someone = Awaited<ReturnType<World["person"]>>;

/** The words of whatever error the work ends in, or nothing when it does not. */
export const errorOf = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return "";
  } catch (e) {
    return String((e as { code?: string }).code ?? e);
  }
};
