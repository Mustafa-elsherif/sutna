import type { Db, LiveEvent } from "@sutna/core";
import pg from "pg";

/** Sutna's days begin at midnight in Cairo, wherever the server stands. */
const HERE = "-c timezone=Africa/Cairo";
const CHANNEL = "sutna_live";
/** A NOTIFY may carry 8000 bytes, which holds the ids of this many people. */
const AT_ONCE = 150;

export interface Postgres extends Db {
  /** Pass live events between every process that shares this database. */
  relay(hear: (people: string[], e: LiveEvent) => void): Promise<(people: string[], e: LiveEvent) => void>;
}

export function postgres(url: string, log: (line: Record<string, unknown>) => void): Postgres {
  const pool = new pg.Pool({
    connectionString: url,
    max: 20,
    options: HERE,
    statement_timeout: 15_000,
    idle_in_transaction_session_timeout: 15_000,
  });
  // A connection that breaks while idle is replaced by the pool. It must not take the server with it.
  pool.on("error", (e) => log({ level: "warn", at: "pool", error: e.message }));
  let ears: pg.Client | null = null;
  let closing = false;

  /** One connection, one transaction, given back clean or not at all. */
  const inside = async <T>(work: (line: pg.PoolClient) => Promise<T>): Promise<T> => {
    const line = await pool.connect();
    let broken: Error | undefined;
    try {
      await line.query("begin");
      const result = await work(line);
      await line.query("commit");
      return result;
    } catch (e) {
      await line.query("rollback").catch((failed: Error) => (broken = failed));
      throw e;
    } finally {
      line.release(broken);
    }
  };

  return {
    tx: (work) => inside((line) => work({ query: async (text, values) => (await line.query(text, values)).rows })),
    script: (text) => inside(async (line) => void (await line.query(text))),
    async close() {
      closing = true;
      await ears?.end();
      await pool.end();
    },
    async relay(hear) {
      const connect = async () => {
        const line = new pg.Client({ connectionString: url });
        line.on("notification", ({ payload }) => {
          const { people, e } = JSON.parse(payload ?? "{}") as { people: string[]; e: LiveEvent };
          hear(people, e);
        });
        line.on("error", () => {
          if (closing) return;
          log({ level: "warn", at: "live", error: "the line fell; calling again" });
          setTimeout(() => void connect().catch((e: unknown) => log({ level: "error", at: "live", error: String(e) })), 2000);
        });
        await line.connect();
        await line.query(`listen ${CHANNEL}`);
        ears = line;
      };
      await connect();
      return (people, e) => {
        for (let i = 0; i < people.length; i += AT_ONCE) {
          pool
            .query("select pg_notify($1, $2)", [CHANNEL, JSON.stringify({ people: people.slice(i, i + AT_ONCE), e })])
            .catch((error: Error) => log({ level: "error", at: "live", error: error.message }));
        }
      };
    },
  };
}
