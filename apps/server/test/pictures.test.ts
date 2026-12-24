import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { folder, makePicture } from "../src/pictures.ts";

const plain = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#cf644b" } });

test("what a phone hides in a photo is left behind, and the photo stands upright", async () => {
  const photo = await plain(3000, 2000)
    .withMetadata({ orientation: 6 })
    .withExif({ IFD0: { Model: "Mona's phone" }, IFD3: { GPSLatitude: "30/1 18/1 0/1", GPSLatitudeRef: "N" } })
    .jpeg()
    .toBuffer();
  expect(photo.includes("Mona's phone")).toBe(true);
  const made = await makePicture(photo);
  expect([made.width, made.height, made.tint]).toEqual([1600, 2400, expect.stringMatching(/^#[cd][0-9a-f]6[0-9a-f]4[0-9a-f]$/)]);
  for (const bytes of [made.large, made.small]) {
    const { exif, format } = await sharp(bytes).metadata();
    expect([exif, format]).toEqual([undefined, "webp"]);
    expect(Buffer.from(bytes).includes("Mona")).toBe(false);
  }
  expect((await sharp(made.small).metadata()).width).toBe(480);
});

test("what is not a picture is refused, and so is one that would fill the memory", async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
  await expect(makePicture(svg)).rejects.toThrow("not taken");
  await expect(makePicture(Buffer.from("<html>"))).rejects.toThrow();
  const vast = await plain(9000, 9000).png({ compressionLevel: 9 }).toBuffer();
  expect(vast.length).toBeLessThan(1_000_000);
  await expect(makePicture(vast)).rejects.toThrow(/pixel limit/);
  const cut = (await plain(800, 800).jpeg().toBuffer()).subarray(0, 2000);
  await expect(makePicture(cut)).rejects.toThrow();
});

test("a picture is kept in the folder, read back and dropped", async () => {
  const root = mkdtempSync(join(tmpdir(), "sutna-"));
  const pictures = folder(root);
  const id = "01900000-0000-7000-8000-0000000000ab";
  await pictures.put(id, await makePicture(await plain(100, 100).png().toBuffer()));
  expect((await pictures.get(id, "small"))?.type).toBe("image/webp");
  expect(readdirSync(join(root, "ab"))).toHaveLength(2);
  await pictures.drop([id]);
  expect(await pictures.get(id, "large")).toBeNull();
});
