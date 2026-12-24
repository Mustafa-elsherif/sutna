import type { LiveEvent } from "@sutna/core/types";

/** What the page and its worker say to each other. */
export interface ToWorker {
  n: number;
  method: string;
  path: string;
  body?: string | ArrayBuffer;
}
export type FromWorker =
  | { kind: "opening"; share: number }
  | { kind: "open" }
  | { kind: "broken"; error: string }
  | { kind: "answer"; n: number; status: number; body: unknown }
  | { kind: "picture"; id: string; large: Uint8Array; small: Uint8Array }
  | { kind: "live"; e: LiveEvent };

export const gone = (path: string): boolean => path === "/session" || path === "/me";
