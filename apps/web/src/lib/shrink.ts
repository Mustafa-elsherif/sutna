import type { Picture } from "@sutna/core/types";
import { reach } from "./api.ts";
import { decent } from "./decent.ts";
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

/** A picture that may not be shown here stops on the device: it is not sent to anyone, not even to be
 * judged. Where the browser cannot look, the server does before anything is kept. */
export async function sendPicture(file: Blob, words = ""): Promise<Picture> {
  const small = await shrink(file);
  if ((await decent(small)) === false) throw new Refused(400, "manners-picture");
  return reach().send(small, words);
}
