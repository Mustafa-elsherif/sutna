/** The real server with invented people, on an empty folder, and one person who has never been here. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asOwner } from "@sutna/core";
import { settingsFrom } from "../../server/src/config.ts";
import { start } from "../../server/src/start.ts";
import { NEWCOMER, SITE } from "./places.ts";

const { server, host } = await start(
  settingsFrom({ SUTNA_DEMO: "true", SUTNA_ORIGIN: SITE, SUTNA_DATA: mkdtempSync(join(tmpdir(), "sutna-")) }),
);
await asOwner(
  host.db,
  (sql) => sql`insert into people (id, email, name, listed_as, role, class_of)
               values (${NEWCOMER}, 'mariam@example.edu', 'Mariam Nabil Fahmy', 'Mariam Nabil Fahmy', 'student', 2030)`,
);
server.listen(new URL(SITE).port);
