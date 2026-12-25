import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { MadePicture, Pictures } from "@sutna/core";
import { inventedPicture } from "@sutna/core/invented";
import sharp from "sharp";
import { decent } from "./decent.ts";

/** Formats that are pixels. An SVG is a program, and is not one of them. */
const TAKEN = new Set(["jpeg", "png", "webp", "heif", "gif"]);
const LARGE = { width: 1600, height: 2400 };
const SMALL = { width: 480, height: 720 };
/** A small file can unfold into a picture that fills the memory. */
const MOST_PIXELS = 60_000_000;
/** Under this on its longest side, a picture is not a photograph or a page of notes. */
const SMALLEST_SIDE = 200;
/** The share of a picture that may be see-through. A window with round corners leaves a little; a
 * sticker is mostly what is not there. */
const SEE_THROUGH = 0.12;

export async function makePicture(bytes: Uint8Array): Promise<MadePicture> {
  const open = () => sharp(bytes, { limitInputPixels: MOST_PIXELS, failOn: "error" });
  const { format, width = 0, height = 0, hasAlpha = false } = await open().metadata();
  if (!TAKEN.has(format)) throw new Error(`${format} is not taken`);
  // How many frames the file holds is only reported to a reader that was opened for them.
  const { pages = 1 } = await sharp(bytes, { limitInputPixels: MOST_PIXELS, animated: true }).metadata();
  if (pages > 1) throw new Error("moving pictures are not taken");
  if (Math.max(width, height) < SMALLEST_SIDE) throw new Error("too small to be a photograph");
  if (hasAlpha) {
    const alpha = await open().extractChannel("alpha").resize(64, 64, { fit: "fill" }).raw().toBuffer();
    if (alpha.filter((a) => a < 16).length > alpha.length * SEE_THROUGH) throw new Error("stickers and cut-outs are not taken");
  }
  // autoOrient turns the pixels the way the camera was held. Nothing else that the file said is kept.
  const fit = { fit: "inside", withoutEnlargement: true } as const;
  const large = await open()
    .autoOrient()
    .resize({ ...LARGE, ...fit })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  if (!(await decent(large.data))) throw new Error("explicit pictures are not taken");
  const small = await sharp(large.data)
    .resize({ ...SMALL, ...fit })
    .webp({ quality: 74 })
    .toBuffer();
  const [r = 0, g = 0, b = 0] = await sharp(large.data).flatten({ background: "#ffffff" }).resize(1, 1).raw().toBuffer();
  const tint = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  return { width: large.info.width, height: large.info.height, tint, large: large.data, small };
}

/** Pictures in a folder, named by their ids and spread over 256 smaller ones. */
export function folder(root: string): Pictures {
  const place = (id: string, size: string) => join(root, id.slice(-2), `${id}.${size}.webp`);
  return {
    make: makePicture,
    async put(id, { large, small }) {
      await mkdir(join(root, id.slice(-2)), { recursive: true });
      await Promise.all(
        (
          [
            ["large", large],
            ["small", small],
          ] as const
        ).map(async ([size, bytes]) => {
          // Written beside and then renamed, so that nobody is ever given half of one.
          const to = place(id, size);
          await writeFile(`${to}.new`, bytes);
          await rename(`${to}.new`, to);
        }),
      );
    },
    async get(id, size) {
      const body = await readFile(place(id, size)).catch(() => null);
      return body && { body, type: "image/webp" };
    },
    async drop(ids) {
      await Promise.all(ids.flatMap((id) => ["large", "small"].map((size) => rm(place(id, size), { force: true }))));
    },
  };
}

/** The pictures of the invented people came with the code, in the folder of the demo. They are read
 * from there, and everything new goes where it always does. */
export function withInvented(pictures: Pictures, demo: string): Pictures {
  return {
    ...pictures,
    async get(id, size) {
      const at = inventedPicture(id);
      if (!at) return pictures.get(id, size);
      const body = await readFile(join(demo, `${at}-${size}.webp`)).catch(() => null);
      return body && { body, type: "image/webp" };
    },
  };
}
