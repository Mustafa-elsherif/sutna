import type { LiveEvent, Picture } from "@sutna/core/types";
import { memory } from "./say.ts";

/** How the page reaches Sutna. A server over the network, or the whole of it in a worker beside us. */
export interface Transport {
  ask(method: string, path: string, body?: unknown): Promise<unknown>;
  send(picture: Blob, words: string): Promise<Picture>;
  /** Where a picture is. The phone apps have to fetch it first, so it may take a moment. */
  picture(id: string, size: "large" | "small"): string | Promise<string>;
  /** Hear what happens, until told to stop. `on` says whether the line is open. */
  live(hear: (e: LiveEvent) => void, on: (open: boolean) => void): () => void;
  /** Begin signing in. */
  enter(back: string): void;
  leave(): Promise<void>;
}

export class Refused extends Error {
  readonly status: number;
  readonly code: string;
  readonly wait: number;
  constructor(status: number, code: string, wait = 0) {
    super(code);
    this.status = status;
    this.code = code;
    this.wait = wait;
  }
}

export const refusedBy = (status: number, body: unknown): Refused => {
  const { error = "broken", wait = 0 } = (typeof body === "object" && body !== null ? body : {}) as {
    error?: string;
    wait?: number;
  };
  return new Refused(status, error, wait);
};

/** Read a stream of events one by one. EventSource cannot carry a token, and fetch can. */
async function read(stream: ReadableStream<Uint8Array>, hear: (e: LiveEvent) => void): Promise<void> {
  const reader = stream.getReader();
  const letters = new TextDecoder();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const events = (rest + letters.decode(value, { stream: true })).split("\n\n");
    rest = events.pop() ?? "";
    for (const e of events) if (e.startsWith("data: ")) hear(JSON.parse(e.slice(6)) as LiveEvent);
  }
}

export interface Holder {
  /** The token, in the phone apps. On the website it is a cookie that scripts cannot read. */
  token(): string | null;
  enter(back: string): void;
  forget(): Promise<void>;
}

export function overNetwork(base: string, holder?: Holder): Transport {
  const headers = (): Record<string, string> => {
    const token = holder?.token();
    return token ? { authorization: `Bearer ${token}` } : {};
  };
  const call = async (path: string, init: RequestInit): Promise<Response> => {
    try {
      return await fetch(`${base}/api${path}`, { credentials: holder ? "omit" : "same-origin", ...init });
    } catch {
      throw new Refused(0, "offline");
    }
  };
  const taken = new Map<string, Promise<string>>();

  return {
    async ask(method, path, body) {
      const answer = await call(path, {
        method,
        headers: { ...headers(), ...(body === undefined ? {} : { "content-type": "application/json" }) },
        body: body === undefined ? null : JSON.stringify(body),
      });
      const given: unknown = await answer.json().catch(() => null);
      if (!answer.ok) throw refusedBy(answer.status, given);
      return given;
    },
    async send(picture, words) {
      const answer = await call(`/pictures?${new URLSearchParams({ words })}`, {
        method: "POST",
        headers: headers(),
        body: picture,
      });
      const given: unknown = await answer.json().catch(() => null);
      if (!answer.ok) throw refusedBy(answer.status, given);
      return given as Picture;
    },
    picture(id, size) {
      const path = `/pictures/${id}/${size}`;
      if (!holder) return `${base}/api${path}`;
      const key = `${id} ${size}`;
      let found = taken.get(key);
      if (!found) {
        found = call(path, { headers: headers() }).then(async (answer) => {
          if (!answer.ok) throw refusedBy(answer.status, null);
          return URL.createObjectURL(await answer.blob());
        });
        found.catch(() => taken.delete(key));
        taken.set(key, found);
        // Two hundred pictures are enough to scroll back through. The oldest is let go.
        if (taken.size > 200) {
          const [oldest] = taken.keys();
          if (oldest) {
            void taken.get(oldest)?.then((url) => URL.revokeObjectURL(url));
            taken.delete(oldest);
          }
        }
      }
      return found;
    },
    live(hear, on) {
      let stopped = false;
      let pause = 1000;
      let line = new AbortController();
      const connect = async () => {
        // It is stopped from outside, by whoever asked to listen.
        // oxlint-disable-next-line no-unmodified-loop-condition
        while (!stopped) {
          line = new AbortController();
          try {
            const answer = await fetch(`${base}/api/live`, {
              headers: headers(),
              signal: line.signal,
              credentials: holder ? "omit" : "same-origin",
            });
            if (answer.status === 401) return;
            if (answer.ok && answer.body) {
              on(true);
              pause = 1000;
              await read(answer.body, hear);
            }
          } catch {
            // The line fell. It is tried again, more and more slowly, and at once when the network is back.
          }
          if (stopped) return;
          on(false);
          await new Promise<void>((done) => {
            const timer = setTimeout(done, pause);
            addEventListener("online", () => (clearTimeout(timer), done()), { once: true });
          });
          pause = Math.min(pause * 2, 60_000);
        }
      };
      void connect();
      return () => {
        stopped = true;
        line.abort();
      };
    },
    enter: (back) => (holder ? holder.enter(back) : location.assign(`${base}/auth/start?${new URLSearchParams({ back })}`)),
    async leave() {
      await call("/session", { method: "DELETE", headers: headers() }).catch(() => null);
      await holder?.forget();
      memory.write("sutna.here", null);
    },
  };
}
