import type { PGlite } from "@electric-sql/pglite";
import type { Db, Tx } from "../db.ts";

/** Postgres inside this very process: for the demo in a browser, for tests, and for trying Sutna on
 * a laptop with nothing installed. */
export function embedded(pg: PGlite): Db {
  return {
    tx: (work) =>
      pg.transaction(async (t) => {
        const tx: Tx = { query: async (text, values) => (await t.query(text, values)).rows as never };
        return work(tx);
      }),
    script: async (text) => {
      await pg.exec(text);
    },
    close: () => pg.close(),
  };
}
