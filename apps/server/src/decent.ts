import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as wasm from "@tensorflow/tfjs-backend-wasm";
import * as tf from "@tensorflow/tfjs";
import type { NSFWJS } from "nsfwjs/core";
import sharp from "sharp";

/** Whether a picture may be shown at a university. A small network looks at each one before it is
 * kept, on this server: no picture is sent to anyone to be judged. It is the open NSFWJS model, which
 * gives each picture a share of five kinds, two of them explicit. It is a sieve and not a judge: what
 * slips through is what reports and moderators are for. */
const EXPLICIT = 0.5;
const REVEALING = 0.9;
const SIDE = 224;

let model: Promise<NSFWJS> | null = null;

async function read(): Promise<NSFWJS> {
  const place = dirname(createRequire(import.meta.url).resolve("@tensorflow/tfjs-backend-wasm/package.json"));
  wasm.setWasmPaths(`${join(place, "dist")}/`);
  await tf.setBackend("wasm");
  await tf.ready();
  const [{ load }, { MobileNetV2MidModel }] = await Promise.all([
    import("nsfwjs/core"),
    import("nsfwjs/models/mobilenet_v2_mid"),
  ]);
  return load("MobileNetV2Mid", { type: "graph", modelDefinitions: [MobileNetV2MidModel] });
}

/** Reads the model once. A failure is not kept, so that the next picture tries again. */
export function warmUp(): Promise<NSFWJS> {
  model ??= read().catch((e: unknown) => {
    model = null;
    throw e;
  });
  return model;
}

/** What the network makes of a picture: the share of it that is explicit, and that is revealing. */
export async function judge(bytes: Uint8Array): Promise<{ explicit: number; revealing: number }> {
  const network = await warmUp();
  const pixels = await sharp(bytes)
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .resize(SIDE, SIDE, { fit: "fill" })
    .raw()
    .toBuffer();
  const picture = tf.tensor3d(new Uint8Array(pixels), [SIDE, SIDE, 3], "int32");
  try {
    const kinds = Object.fromEntries((await network.classify(picture)).map((k) => [k.className, k.probability]));
    return { explicit: (kinds.Porn ?? 0) + (kinds.Hentai ?? 0), revealing: kinds.Sexy ?? 0 };
  } finally {
    picture.dispose();
  }
}

export async function decent(bytes: Uint8Array): Promise<boolean> {
  const { explicit, revealing } = await judge(bytes);
  return explicit < EXPLICIT && revealing < REVEALING;
}
