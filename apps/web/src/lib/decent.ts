import { decentOf, type Shares } from "@sutna/core/decency";
// The bundler gives the address of the worker that it made.
// oxlint-disable-next-line import/default
import place from "./look.worker.ts?worker&url";
import { vouch } from "./worker.ts";

let worker: Worker | null = null;
let n = 0;

/** Whether a picture may be sent. It is looked at here, on the device, so that one that may not is
 * never sent to anyone. Undefined when this browser cannot look: the server always does. */
export async function decent(picture: Blob): Promise<boolean | undefined> {
  if (typeof OffscreenCanvas === "undefined") return undefined;
  worker ??= new Worker(vouch(place), { type: "module" });
  const [one, mine] = [worker, (n += 1)];
  const answer = await new Promise<{ shares?: Shares }>((done) => {
    const hear = ({ data }: MessageEvent<{ n: number; shares?: Shares }>) => {
      if (data.n !== mine) return;
      one.removeEventListener("message", hear);
      done(data);
    };
    one.addEventListener("message", hear);
    one.addEventListener("error", () => done({}), { once: true });
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    one.postMessage({ n: mine, picture });
  });
  return answer.shares && decentOf(answer.shares);
}
