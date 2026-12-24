import type { PGlite } from "@electric-sql/pglite";
import type { Db, Tx } from "../db.ts";

/** Postgres inside this very process: for the demo in a browser, for tests, and for trying Sutna on
 * a laptop with nothing installed. */
export function embedded(pg: PGlite): Db {
  const ready = pg.exec("set timezone = 'Africa/Cairo'");
  return {
    async tx(work) {
      await ready;
      return pg.transaction((t) => {
        const tx: Tx = { query: async (text, values) => (await t.query(text, values)).rows as never };
        return work(tx);
      });
    },
    async script(text) {
      await ready;
      await pg.transaction((t) => t.exec(text));
    },
    close: () => pg.close(),
  };
}
