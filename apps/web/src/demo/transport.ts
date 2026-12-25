import { inventedPicture } from "@sutna/core/invented";
import type { LiveEvent, Picture } from "@sutna/core/types";
import { openingAt } from "../lib/opening.ts";
import { languageNow } from "../lib/say.ts";
import { refusedBy, type Transport } from "../lib/transport.ts";
import { vouch } from "../lib/worker.ts";
import type { FromWorker, ToWorker } from "./post.ts";
// The bundler gives the address of the worker that it made.
// oxlint-disable-next-line import/default
import place from "./worker.ts?worker&url";

export function inside(): Transport {
  const worker = new Worker(vouch(place), { type: "module", name: `sutna-${languageNow()}` });
  const waiting = new Map<number, { done: (body: unknown) => void; refuse: (e: Error) => void }>();
  const kept = new Map<string, { large: string; small: string }>();
  const ears = new Set<(e: LiveEvent) => void>();
  let n = 0;

  worker.addEventListener("message", ({ data }: MessageEvent<FromWorker>) => {
    switch (data.kind) {
      case "opening":
        openingAt(data.share);
        break;
      case "open":
        openingAt(1);
        break;
      case "broken":
        console.error(data.error);
        for (const { refuse } of waiting.values()) refuse(new Error(data.error));
        waiting.clear();
        break;
      case "answer": {
        const who = waiting.get(data.n);
        waiting.delete(data.n);
        if (data.status === 200) who?.done(data.body);
        else who?.refuse(refusedBy(data.status, data.body));
        break;
      }
      case "picture": {
        const url = (bytes: Uint8Array) => URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/webp" }));
        kept.set(data.id, { large: url(data.large), small: url(data.small) });
        break;
      }
      case "live":
        for (const hear of ears) hear(data.e);
    }
  });
  const post = (method: string, path: string, body?: string | ArrayBuffer): Promise<unknown> =>
    new Promise((done, refuse) => {
      n += 1;
      waiting.set(n, { done, refuse });
      const message: ToWorker = { n, method, path, body };
      worker.postMessage(message, body instanceof ArrayBuffer ? [body] : []);
    });

  return {
    ask: (method, path, body) => post(method, path, body === undefined ? undefined : JSON.stringify(body)),
    send: async (picture, words) =>
      (await post("POST", `/pictures?${new URLSearchParams({ words })}`, await picture.arrayBuffer())) as Picture,
    picture(id, size) {
      // Those that came with the demo stand beside the page. Those added since are kept here.
      const at = inventedPicture(id);
      return at ? `demo/${at}-${size}.webp` : (kept.get(id)?.[size] ?? "");
    },
    live(hear, on) {
      ears.add(hear);
      on(true);
      return () => ears.delete(hear);
    },
    enter: () => {},
    async leave() {
      await post("DELETE", "/session");
    },
  };
}
