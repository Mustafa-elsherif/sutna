import { readFileSync } from "node:fs";
import { z } from "zod";

const list = z
  .string()
  .default("")
  .transform((s) =>
    s
      .split(/[\s,]+/)
      .map((x) => x.trim())
      .filter(Boolean),
  );
const given = z.string().trim().min(1).optional();

const Settings = z.object({
  SUTNA_ORIGIN: z
    .url()
    .default("http://localhost:8080")
    .transform((u) => new URL(u).origin),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  /** Where Postgres is. Without it the data lives in SUTNA_DATA, which is right for trying Sutna and
   * for nothing more. */
  DATABASE_URL: given,
  SUTNA_DATA: z.string().default("./data"),
  /** The university's Microsoft directory, and what Sutna is called in it. */
  SUTNA_TENANT: given,
  SUTNA_CLIENT: given,
  SUTNA_SECRET: given,
  SUTNA_DOMAINS: list.pipe(z.array(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i))),
  SUTNA_ADMINS: list,
  /** The keys that let Sutna call phones and browsers. `npm run push-keys -w apps/server` makes a pair. */
  SUTNA_PUSH_PUBLIC: given,
  SUTNA_PUSH_PRIVATE: given,
  SUTNA_PUSH_CONTACT: given,
  /** How many proxies stand before this server and may be believed about whose address it is. */
  SUTNA_PROXIES: z.coerce.number().int().min(0).max(3).default(0),
  /** Fill it with invented people and let anyone in as any of them. */
  SUTNA_DEMO: z.stringbool().default(false),
  /** What the invented people speak: Arabic, or English for a visitor who does not read it. */
  SUTNA_DEMO_LANGUAGE: z.enum(["ar", "en"]).default("ar"),
});
export type Settings = z.output<typeof Settings>;

/** Read the settings. NAME_FILE may point at a file instead, as Docker's secrets do. What is empty was
 * not given. */
export function settingsFrom(env: Record<string, string | undefined>): Settings {
  const from: Record<string, string | undefined> = { ...env };
  for (const [name, path] of Object.entries(env)) {
    if (path && name.endsWith("_FILE") && /^(SUTNA_|DATABASE_)/.test(name))
      from[name.slice(0, -5)] = readFileSync(path, "utf8").trim();
  }
  const read = Settings.safeParse(Object.fromEntries(Object.entries(from).filter(([, value]) => value !== "")));
  if (!read.success) throw new Error(`The settings are not right:\n${z.prettifyError(read.error)}`);
  const s = read.data;

  const door = [s.SUTNA_TENANT, s.SUTNA_CLIENT, s.SUTNA_SECRET].filter(Boolean).length;
  if (s.SUTNA_DEMO && door > 0)
    throw new Error("SUTNA_DEMO lets anyone in as anyone. It cannot stand beside the university's real sign-in.");
  if (!s.SUTNA_DEMO && door < 3) {
    throw new Error(
      "Nobody could sign in: set SUTNA_TENANT, SUTNA_CLIENT and SUTNA_SECRET, or SUTNA_DEMO=true to look around with invented people.",
    );
  }
  if (door === 3 && s.SUTNA_DOMAINS.length === 0)
    throw new Error("Set SUTNA_DOMAINS to the university's addresses, such as sut.edu.eg.");
  const { protocol, hostname } = new URL(s.SUTNA_ORIGIN);
  if (protocol !== "https:" && hostname !== "localhost")
    throw new Error("SUTNA_ORIGIN has to be https: the session cookie is not sent without it.");
  return s;
}
