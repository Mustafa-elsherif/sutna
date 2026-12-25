import { PGlite } from "@electric-sql/pglite";
import {
  asOwner,
  createSutna,
  embedded,
  type Host,
  Limits,
  Patience,
  Live,
  type LiveEvent,
  type MadePicture,
  migrate,
} from "@sutna/core";
import { seed } from "@sutna/core/demo";
import { gone, type FromWorker, type ToWorker } from "./post.ts";

/** The whole of Sutna in a worker: the same code as on a server, over a Postgres that lives in this
 * page's memory. Nothing it is told leaves the device, and closing the page forgets it. */

const steps = import.meta.glob<string>("../../../../packages/core/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});
// oxlint-disable-next-line unicorn/require-post-message-target-origin
const tell = (message: FromWorker) => (self as unknown as Worker).postMessage(message);

/** The database is 5 MB when packed. It is unpacked here, because not every host packs it. A host
 * that says a .gz is packed has the browser unpack it on the way, and the first two bytes tell. */
async function unpack(name: string, seen: (bytes: number) => void): Promise<Response> {
  const kept = await caches.open("sutna-demo").catch(() => null);
  const url = new URL(`../database/${name}.gz`, self.location.href).href;
  let answer = await kept?.match(url);
  if (!answer) {
    answer = await fetch(url);
    if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
    void kept?.put(url, answer.clone()).catch(() => {});
  }
  const line = (answer.body as ReadableStream<Uint8Array<ArrayBuffer>>).getReader();
  const { value: first = new Uint8Array() } = await line.read();
  const whole = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(out) {
      seen(first.length);
      out.enqueue(first);
    },
    async pull(out) {
      const { done, value } = await line.read();
      if (done) return out.close();
      seen(value.length);
      out.enqueue(value);
    },
    cancel: (why) => line.cancel(why),
  });
  const packed = first[0] === 0x1f && first[1] === 0x8b;
  return new Response(packed ? whole.pipeThrough(new DecompressionStream("gzip")) : whole);
}

const bitmapOf = async (
  image: ImageBitmap,
  width: number,
  height: number,
  quality: number,
): Promise<{ bytes: Uint8Array; canvas: OffscreenCanvas }> => {
  const scale = Math.min(1, width / image.width, height / image.height);
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { bytes: new Uint8Array(await (await canvas.convertToBlob({ type: "image/webp", quality })).arrayBuffer()), canvas };
};

/** Whether a file holds more than one frame, where the browser can say. */
async function moves(bytes: Uint8Array): Promise<boolean> {
  const type = bytes[0] === 0x47 ? "image/gif" : bytes[0] === 0x52 ? "image/webp" : "";
  if (!type || typeof ImageDecoder === "undefined") return false;
  const reader = new ImageDecoder({ data: bytes.slice(), type });
  await reader.tracks.ready;
  const many = (reader.tracks.selectedTrack?.frameCount ?? 1) > 1;
  reader.close();
  return many;
}

/** What sharp does on the server, a canvas does here. Only the check for explicit pictures needs the
 * server: its model weighs more than this whole page. */
async function makePicture(bytes: Uint8Array): Promise<MadePicture> {
  const image = await createImageBitmap(new Blob([bytes as BlobPart]));
  if (Math.max(image.width, image.height) < 200) throw new Error("too small to be a photograph");
  if (await moves(bytes)) throw new Error("moving pictures are not taken");
  const look = new OffscreenCanvas(48, 48).getContext("2d", { willReadFrequently: true });
  look?.drawImage(image, 0, 0, 48, 48);
  const pixels = look?.getImageData(0, 0, 48, 48).data ?? [];
  let clear = 0;
  for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] ?? 255) < 16) clear += 1;
  if (clear > 48 * 48 * 0.12) throw new Error("stickers and cut-outs are not taken");
  const large = await bitmapOf(image, 1600, 2400, 0.82);
  const small = await bitmapOf(image, 480, 720, 0.74);
  const dot = new OffscreenCanvas(1, 1).getContext("2d");
  dot?.drawImage(image, 0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = dot?.getImageData(0, 0, 1, 1).data ?? [];
  image.close();
  return {
    width: large.canvas.width,
    height: large.canvas.height,
    tint: `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`,
    large: large.bytes,
    small: small.bytes,
  };
}

async function open(): Promise<{ host: Host; ask: (r: Request) => Promise<Response> }> {
  const all = 5_400_000;
  let have = 0;
  const seen = (bytes: number) => {
    have += bytes;
    tell({ kind: "opening", share: Math.min(0.95, (have / all) * 0.9) });
  };
  const wasm = { headers: { "content-type": "application/wasm" } };
  const [database, data, first] = await Promise.all([
    unpack("pglite.wasm", seen).then((r) => WebAssembly.compileStreaming(new Response(r.body, wasm))),
    unpack("pglite.data", seen).then((r) => r.blob()),
    unpack("initdb.wasm", seen).then((r) => WebAssembly.compileStreaming(new Response(r.body, wasm))),
  ]);
  const db = embedded(await PGlite.create({ pgliteWasmModule: database, fsBundle: data, initdbWasmModule: first }));
  await migrate(
    db,
    Object.entries(steps).map(([path, text]) => ({ name: path.split("/").at(-1) as string, text })),
  );
  // The page says in the worker's name which language it is read in.
  await seed(db, self.name === "sutna-en" ? "en" : "ar");
  const host: Host = {
    db,
    origin: self.location.origin,
    live: new Live(),
    limits: new Limits(),
    patience: new Patience(),
    demo: true,
    inside: true,
    log: (line) => console.warn(line),
    pictures: {
      make: makePicture,
      // The page keeps the pictures itself: it is the one that shows them.
      put: async (id, { large, small }) => tell({ kind: "picture", id, large, small }),
      get: async () => null,
      drop: async () => {},
    },
  };
  const app = createSutna(host);
  return { host, ask: async (r) => app.fetch(r) };
}

const opened = open();
opened.then(
  () => tell({ kind: "open" }),
  (e: unknown) => tell({ kind: "broken", error: String(e) }),
);

let token: string | null = null;
let stop = () => {};

addEventListener("message", ({ data }: MessageEvent<ToWorker>) => {
  void (async () => {
    const { host, ask } = await opened;
    const { n, method, path, body } = data;
    const answer = await ask(
      new Request(`${self.location.origin}/api${path}`, {
        method,
        headers: {
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(typeof body === "string" ? { "content-type": "application/json" } : {}),
        },
        body: body as BodyInit | undefined,
      }),
    );
    const given: unknown = await answer.json().catch(() => null);
    if (answer.ok && path === "/session/demo") {
      token = (given as { token: string }).token;
      const { person } = JSON.parse(body as string) as { person: string };
      stop();
      stop = host.live.listen(person, (e: LiveEvent) => tell({ kind: "live", e }));
      await asOwner(host.db, (sql) => sql`update people set seen_at = now() where id = ${person}`);
    }
    if (method === "DELETE" && gone(path)) {
      stop();
      token = null;
    }
    tell({ kind: "answer", n, status: answer.status, body: given });
  })().catch((e: unknown) => tell({ kind: "answer", n: data.n, status: 500, body: { error: "broken", why: String(e) } }));
});
