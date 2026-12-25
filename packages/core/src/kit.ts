import type { Context, Handler } from "hono";
import { z } from "zod";
import { asOwner, asPerson, type Sql, type Who } from "./db.ts";
import { look, type Manners } from "./manners.ts";
import type { Host, Measure } from "./host.ts";

export type Env = { Variables: { who: Who; session: string } };

/** Something was asked that will not be done. The page has words for each code. */
export class Refusal extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 429;
  readonly code: string;
  readonly wait: number;
  constructor(status: Refusal["status"], code: string, wait = 0) {
    super(code);
    this.status = status;
    this.code = code;
    this.wait = wait;
  }
}

/** What the database says no with, in the page's words. */
export function refusalOf(e: unknown): Refusal | null {
  if (e instanceof Refusal) return e;
  if (e instanceof z.ZodError) {
    const manners = e.issues.find((i) => i.message.startsWith("manners:"));
    return new Refusal(400, manners ? manners.message.replace(":", "-") : "not-understood");
  }
  const state = (e as { code?: unknown } | null)?.code;
  switch (state) {
    case "42501":
      return new Refusal(403, "not-allowed");
    case "P0002":
      return new Refusal(404, "not-there");
    case "23505":
      return new Refusal(409, "already");
    case "55000":
      return new Refusal(409, (e as Error).message.replaceAll(" ", "-"));
    case "23503":
    case "23514":
    case "22P02":
    case "22001":
    case "22003":
    case "22007":
    case "22008":
      return new Refusal(400, "not-understood");
    default:
      return null;
  }
}

export interface Act<I> {
  input: I;
  who: Who;
  sql: Sql;
  host: Host;
  c: Context<Env>;
  /** Run once what was written is safely written, such as telling others. */
  after(work: () => unknown): void;
}

/** A route: check what came in, then do the work in one transaction as the person who asks. */
export type Doing = <S extends z.ZodType, R>(
  measure: Measure,
  shape: S,
  work: (a: Act<z.output<S>>) => Promise<R>,
) => Handler<Env>;

export function doing(host: Host): Doing {
  return (measure, shape, work) => async (c) => {
    const who = c.get("who");
    const wait = host.limits.take(who.id, measure);
    if (wait) throw new Refusal(429, "slow-down", wait);
    // Reading, reporting and one's own account stay open to whoever a moderator has restricted.
    if (who.restricted && !["read", "report", "account"].includes(measure) && c.req.method !== "DELETE")
      throw new Refusal(403, "restricted", who.restricted);
    const writing = measure === "write" || measure === "post" || measure === "message";
    const paused = writing ? (host.patience?.left(who.id) ?? 0) : 0;
    if (paused) throw new Refusal(429, "paused", paused);
    const reading = c.req.method === "GET";
    const sent = !reading && c.req.header("content-type")?.startsWith("application/json");
    const body = reading ? c.req.query() : sent ? await c.req.json<unknown>().catch(() => null) : {};
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Refusal(400, "not-understood");
    let input: z.output<typeof shape>;
    try {
      input = shape.parse({ ...body, ...c.req.param() }) as z.output<typeof shape>;
    } catch (e) {
      const refusal = refusalOf(e);
      if (refusal?.code.startsWith("manners-")) {
        const now = host.patience?.note(who.id) ?? 0;
        // That it happened is counted for the moderators. What it said goes nowhere.
        await asOwner(host.db, (sql) => sql`select app.count_refusal(${who.id})`);
        host.log({ level: "info", at: "manners", breach: refusal.code.slice(8), paused: now });
        if (now) throw new Refusal(429, "paused", now);
      }
      throw refusal ?? e;
    }
    const later: (() => unknown)[] = [];
    const result = await asPerson(host.db, who, (sql) => work({ input, who, sql, host, c, after: (w) => later.push(w) }));
    for (const w of later) {
      Promise.resolve()
        .then(w)
        .catch((e: unknown) => host.log({ level: "error", at: "after", error: String(e) }));
    }
    return c.json((result ?? {}) as object);
  };
}

/** The one row, or a refusal when there is none that this person may see or change. */
export function one<T>(rows: T[]): T {
  const [row] = rows;
  if (row === undefined) throw new Refusal(404, "not-there");
  return row;
}

export const id = z.uuid();
export const byId = z.object({ id });
export const nothingMore = z.object({});
/** Text as people meant it: one form for each letter, no invisible marks that turn or hide words. */
export const text = (min: number, max: number) =>
  z
    .string()
    .transform((s) =>
      s
        .normalize("NFC")
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    )
    .pipe(z.string().min(min).max(max));
/** Text that other people will read. Refused, with the reason, when it breaks the rules in
 * manners.ts. Nothing is rewritten: the writer is told what to change. */
export const said = (min: number, max: number, how: Manners = {}) =>
  text(min, max).superRefine((written, ctx) => {
    const verdict = look(written, how);
    if (!verdict.ok) ctx.addIssue({ code: "custom", message: `manners:${verdict.breach}` });
  });
export const link = z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(300);
export const tint = z.enum(["purple", "coral", "teal"]);
export const day = z.iso.date();
export const moment = z.iso.datetime({ offset: true });
export const classYear = z.coerce.number().int().min(2024).max(2100);
