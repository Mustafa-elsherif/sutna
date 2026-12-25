/** The database as the rest of the code sees it. Two drivers fit behind it: a pool of connections
 * to Postgres on a server, and Postgres itself running inside a page or a test. */

export type Row = Record<string, unknown>;

export interface Tx {
  query<T = Row>(text: string, values?: unknown[]): Promise<T[]>;
}

export interface Db {
  /** Run in one transaction as the owner of the tables. Only sign-in, upkeep and `asPerson` do. */
  tx<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  /** Run many statements in one transaction, as a migration does. */
  script(text: string): Promise<void>;
  close(): Promise<void>;
}

export interface Who {
  id: string;
  role: "student" | "assistant" | "professor" | "staff" | "graduate";
  school: string | null;
  program: string | null;
  class_of: number | null;
  state: "new" | "active" | "suspended" | "left";
  language: "ar" | "en";
  moderator: boolean;
  admin: boolean;
  /** Seconds until this person may write again, when a moderator has stopped them for a while. */
  restricted?: number;
}

/** A piece of SQL with its values, to be put inside another. */
export class Part {
  readonly strings: readonly string[];
  readonly values: readonly unknown[];
  constructor(strings: readonly string[], values: readonly unknown[]) {
    this.strings = strings;
    this.values = values;
  }
}
export const part = (strings: TemplateStringsArray, ...values: unknown[]) => new Part(strings, values);
export const nothing = new Part([""], []);

function flatten(p: Part, text: string[], values: unknown[]): void {
  p.strings.forEach((s, i) => {
    text.push(s);
    if (i >= p.values.length) return;
    const v = p.values[i];
    if (v instanceof Part) flatten(v, text, values);
    else {
      values.push(v === undefined ? null : v);
      text.push(`$${values.length}`);
    }
  });
}

/** Values never become part of the text: they travel beside it. */
export type Sql = <T = Row>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T[]>;

export function speak(tx: Tx): Sql {
  return (strings, ...values) => {
    const text: string[] = [];
    const flat: unknown[] = [];
    flatten(new Part(strings, values), text, flat);
    return tx.query(text.join(""), flat);
  };
}

/** Run as a person. The role owns nothing, and the policies in the migrations decide what it sees. */
export function asPerson<T>(db: Db, who: Who | null, work: (sql: Sql) => Promise<T>): Promise<T> {
  return db.tx(async (tx) => {
    await tx.query(
      `select set_config('app.me', $1, true), set_config('app.my_role', $2, true),
              set_config('app.my_school', $3, true), set_config('app.my_program', $4, true),
              set_config('app.my_class', $5, true), set_config('role', 'sutna_app', true)`,
      [who?.id ?? "", who?.role ?? "", who?.school ?? "", who?.program ?? "", who?.class_of ? String(who.class_of) : ""],
    );
    return work(speak(tx));
  });
}

export const asOwner = <T>(db: Db, work: (sql: Sql) => Promise<T>): Promise<T> => db.tx((tx) => work(speak(tx)));

export interface Migration {
  name: string;
  text: string;
}

/** Bring the tables up to date. Each file runs once, whole or not at all, in the order of its name.
 * When several processes start together, one does it and the others find it done. */
export async function migrate(db: Db, files: Migration[]): Promise<string[]> {
  await db.script(`
    select pg_advisory_xact_lock(7000);
    create table if not exists schema_steps (name text primary key, at timestamptz not null default now());`);
  const ran: string[] = [];
  for (const { name, text } of files.toSorted((a, b) => a.name.localeCompare(b.name))) {
    const [done] = await db.tx((tx) => tx.query("select name from schema_steps where name = $1", [name]));
    if (done) continue;
    try {
      await db.script(`
        select pg_advisory_xact_lock(7000);
        insert into schema_steps (name) values ('${name.replaceAll("'", "''")}');
        ${text}`);
      ran.push(name);
    } catch (e) {
      const [since] = await db.tx((tx) => tx.query("select name from schema_steps where name = $1", [name]));
      if (!since) throw e;
    }
  }
  return ran;
}
