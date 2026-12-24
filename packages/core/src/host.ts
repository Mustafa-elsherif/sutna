import type { Db } from "./db.ts";
import type { LiveEvent } from "./types.ts";

/** What Sutna needs from the place it runs in. A server gives it a pool of connections, a folder and
 * Microsoft's sign-in; the demo gives it a database inside the page. */
export interface Host {
  db: Db;
  /** Where people open it, as https://sutna.example. */
  origin: string;
  /** Other origins that may call with a token: the phone apps' own pages. */
  apps?: string[];
  pictures: Pictures;
  live: Live;
  limits: Limits;
  /** Counts refused writing and pauses somebody who keeps breaking the rules. */
  patience?: Patience;
  /** Send one notice to a phone or a browser that asked for it. "gone" when it no longer listens. */
  push?(to: PushAddress, note: PushNote): Promise<"sent" | "gone">;
  /** The key that browsers need before they can ask to be told. */
  pushKey?: string;
  directory?: Directory;
  /** True only where every person is invented. It lets anyone enter as any of them. */
  demo?: boolean;
  /** True when the page and this code are one program, with no network and no other site between. */
  inside?: boolean;
  log(line: Record<string, unknown>): void;
}

export type PictureSize = "large" | "small";
export interface MadePicture {
  width: number;
  height: number;
  /** The colour shown while it loads. */
  tint: string;
  large: Uint8Array;
  small: Uint8Array;
}
export interface Pictures {
  /** Draw the picture again from its pixels, which leaves behind everything else that was in the
   * file. Throws when it is not a picture. */
  make(bytes: Uint8Array): Promise<MadePicture>;
  put(id: string, picture: MadePicture): Promise<void>;
  get(id: string, size: PictureSize): Promise<{ body: Uint8Array | ReadableStream; type: string } | null>;
  drop(ids: string[]): Promise<void>;
}

export interface PushAddress {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
export interface PushNote {
  title: string;
  body: string;
  path: string;
  tag: string;
}

/** Someone the university's directory has vouched for. */
export interface Vouched {
  subject: string;
  email: string;
  name: string;
  role: "student" | "assistant" | "professor" | "staff";
  admin: boolean;
}
export interface Directory {
  /** Where to send the browser to sign in. */
  door(to: { state: string; nonce: string; challenge: string }): string;
  /** Trade the code that came back for a person. Throws when anything about it is not right. */
  vouch(from: { code: string; verifier: string; nonce: string }): Promise<Vouched>;
}

/** Tells open pages that something happened. It says what kind of thing and where, never the words:
 * the page then asks for them, and the database decides whether it may have them. */
export class Live {
  readonly #open = new Map<string, Set<(e: LiveEvent) => void>>();
  /** Set where more than one process serves, to pass events between them. */
  relay?: (people: string[], e: LiveEvent) => void;

  listen(person: string, hear: (e: LiveEvent) => void): () => void {
    let ears = this.#open.get(person);
    if (!ears) this.#open.set(person, (ears = new Set()));
    ears.add(hear);
    return () => {
      ears.delete(hear);
      if (ears.size === 0) this.#open.delete(person);
    };
  }

  tell(people: string[], e: LiveEvent): void {
    if (this.relay) this.relay(people, e);
    else this.hear(people, e);
  }

  hear(people: string[], e: LiveEvent): void {
    for (const person of new Set(people)) for (const hear of this.#open.get(person) ?? []) hear(e);
  }

  isHere(person: string): boolean {
    return this.#open.has(person);
  }
}

/** How much of each kind of thing one person may do: `many` at once, and refilled over `minutes`. */
const ALLOWED = {
  read: { many: 240, minutes: 1 },
  write: { many: 40, minutes: 5 },
  post: { many: 12, minutes: 30 },
  message: { many: 60, minutes: 1 },
  picture: { many: 40, minutes: 10 },
  react: { many: 90, minutes: 1 },
  meet: { many: 30, minutes: 60 },
  report: { many: 10, minutes: 60 },
  account: { many: 5, minutes: 60 },
  door: { many: 20, minutes: 10 },
} as const;
export type Measure = keyof typeof ALLOWED;

/** Writing that breaks the rules in manners.ts is refused one piece at a time. Somebody who keeps
 * going is asked to stop for a while: three refusals inside ten minutes pause their writing for a
 * quarter of an hour. Nothing is hidden and nothing is deleted; suspending an account stays a
 * decision for a moderator, in the open, with a reason. */
const REFUSALS = 3;
const WINDOW_MS = 10 * 60_000;
const PAUSE_MS = 15 * 60_000;

export class Patience {
  readonly #seen = new Map<string, { refusals: number; since: number; until: number }>();
  readonly #now: () => number;
  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  /** Seconds left of a pause, or 0 when the person may write. */
  left(whose: string): number {
    const was = this.#seen.get(whose);
    const now = this.#now();
    return was && was.until > now ? Math.ceil((was.until - now) / 1000) : 0;
  }

  /** Counts one refusal and returns the seconds of any pause it brings on. */
  note(whose: string): number {
    const now = this.#now();
    const was = this.#seen.get(whose);
    const fresh = !was || now - was.since > WINDOW_MS;
    const refusals = (fresh ? 0 : was.refusals) + 1;
    const until = refusals >= REFUSALS ? now + PAUSE_MS : 0;
    this.#seen.set(whose, { refusals: until ? 0 : refusals, since: fresh ? now : was.since, until });
    if (this.#seen.size > 50_000) {
      for (const [key, { since, until: u }] of this.#seen) {
        if (now - since > WINDOW_MS && u < now) this.#seen.delete(key);
      }
    }
    return until ? Math.ceil(PAUSE_MS / 1000) : 0;
  }
}

export class Limits {
  readonly #left = new Map<string, { left: number; at: number }>();
  readonly #now: () => number;
  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  /** Seconds to wait, or 0 when it may go on. */
  take(whose: string, what: Measure): number {
    const { many, minutes } = ALLOWED[what];
    const perMs = many / (minutes * 60_000);
    const key = `${what} ${whose}`;
    const now = this.#now();
    const was = this.#left.get(key);
    const left = was ? Math.min(many, was.left + (now - was.at) * perMs) : many;
    if (left < 1) {
      this.#left.set(key, { left, at: now });
      return Math.ceil((1 - left) / perMs / 1000);
    }
    this.#left.set(key, { left: left - 1, at: now });
    if (this.#left.size > 50_000) this.#forget(now);
    return 0;
  }

  #forget(now: number): void {
    for (const [key, { at }] of this.#left) if (now - at > 3_600_000) this.#left.delete(key);
  }
}
