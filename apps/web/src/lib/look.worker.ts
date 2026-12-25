import { KINDS, type Shares, SIDE } from "@sutna/core/decency";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";
import plain from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url";
import simd from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url";
import threads from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url";
import { type GraphModel, loadGraphModel } from "@tensorflow/tfjs-converter";
import { ready, setBackend, tensor4d, type Tensor, tidy } from "@tensorflow/tfjs-core";

/** Looks at a picture on the device it is on. The model is fetched once, when the first picture is
 * chosen, and the picture itself goes nowhere from here. */
let network: Promise<GraphModel> | null = null;

async function open(): Promise<GraphModel> {
  const at = (path: string) => new URL(path, self.location.href).href;
  setWasmPaths({
    "tfjs-backend-wasm.wasm": at(plain),
    "tfjs-backend-wasm-simd.wasm": at(simd),
    "tfjs-backend-wasm-threaded-simd.wasm": at(threads),
  });
  await setBackend("wasm");
  await ready();
  return loadGraphModel(at("../model/model.json"));
}

async function sharesOf(picture: Blob): Promise<Shares> {
  network ??= open().catch((e: unknown) => {
    network = null;
    throw e;
  });
  const [model, image] = await Promise.all([network, createImageBitmap(picture)]);
  const pen = new OffscreenCanvas(SIDE, SIDE).getContext("2d") as OffscreenCanvasRenderingContext2D;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, SIDE, SIDE);
  pen.imageSmoothingQuality = "high";
  pen.drawImage(image, 0, 0, SIDE, SIDE);
  image.close();
  const { data } = pen.getImageData(0, 0, SIDE, SIDE);
  const pixels = new Float32Array(SIDE * SIDE * 3);
  for (let i = 0; i < SIDE * SIDE; i++) for (let c = 0; c < 3; c++) pixels[i * 3 + c] = (data[i * 4 + c] ?? 0) / 255;
  const out = tidy(() => model.predict(tensor4d(pixels, [1, SIDE, SIDE, 3])) as Tensor);
  const shares = await out.data();
  out.dispose();
  return Object.fromEntries(KINDS.map((k, i) => [k, shares[i]]));
}

self.addEventListener("message", ({ data }: MessageEvent<{ n: number; picture: Blob }>) => {
  sharesOf(data.picture).then(
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    (shares) => self.postMessage({ n: data.n, shares }),
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    (e: unknown) => self.postMessage({ n: data.n, error: String(e) }),
  );
});
