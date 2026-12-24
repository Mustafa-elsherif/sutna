import type { Picture } from "@sutna/core/types";
import { reach } from "./api.ts";
import { Refused } from "./transport.ts";

const LONGEST = 2048;

/** A phone's photo is ten times what a page can show. It is made smaller here, before it costs
 * anyone's data, and drawing it again also leaves behind where it was taken. */
export async function shrink(file: Blob): Promise<Blob> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Refused(400, "not-a-picture");
  }
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const made = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.88));
  // Safari gives a PNG when asked for WebP. A JPEG is a tenth of it.
  const small =
    made?.type === "image/webp" ? made : await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
  if (!small) throw new Refused(400, "not-a-picture");
  return small;
}

export const sendPicture = async (file: Blob, words = ""): Promise<Picture> => reach().send(await shrink(file), words);
