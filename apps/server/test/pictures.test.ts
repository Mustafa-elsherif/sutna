import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { judge } from "../src/decent.ts";
import { folder, makePicture } from "../src/pictures.ts";

/** A two-frame GIF: the smallest honest moving picture to try the door with. */
const MOVING =
  "R0lGODlhkAGQAYEAAM9kSwAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAkAGQAQAI/wABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJsqXLlzBjypxJs6bNmzhz6tzJs6fPn0CDCh1KtKjRo0iTKl3KtKnTp1CjSp1KtarVq1izat3KtavXr2DDih1LtqzZs2jTql3Ltq3bt3Djyp1Lt67du3jz6t3Lt6/fv4ADCx5MuLDhw4gTK17MuLHjx5AjS55MubLly5gza97MubPnz6BDix5NurTp06hTq17NurXr17Bjy55Nu7bt27hz697Nu7fv38CDCx9OvLjx48iTK1/OvLnz59CjS59Ovbr169iza9/Ovbv37+DDi/8fT768+fPo06tfz769+/fw48ufT7++/fv48+vfz7+///8ABijggAQWaOCBCCao4IIMNujggxBGKOGEFFZo4YUYZqjhhhx26OGHIIYo4ogklmjiiSimqOKKLLbo4oswxijjjDTWaOONOOao44489ujjj0AGKeSQRBZp5JFIJqnkkkw26eSTUEYp5ZRUVmnllVhmqeWWXHbp5ZdghinmmGSWaeaZaKap5ppstunmm3DGKeecdNZp55145qnnnnz26eefgAYq6KCEFmrooYgmquiijDbq6KOQRirppJRWaumlmGaq6aacdurpp6CGKuqopJZq6qmopqrqqqy26uqrsMaoKuustNZq66245qrrrrz26uuvwAYr7LDEFmvsscgmq+yyzDbr7LPQRivttNRWa+212Gar7bbcduvtt+CGK+645JZr7rnopqvuuuy26+678MYr77z01mvvvfjmq+++/Pbr778AByzwwAQXbPDBCCes8MIMN+zwwxBHLPHEFFds8cUYZ6zxxhx37PHHIIcs8sgkl2zyySinrPLKLLfs8sswxyzzzDTXnFZAACH5BAEUAAEALAAAAACQAZABgStMfgAAAAAAAAAAAAj/AAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmTKFOqXMmypcuXMGPKnEmzps2bOHPq3Mmzp8+fQIMKHUq0qNGjSJMqXcq0qdOnUKNKnUq1qtWrWLNq3cq1q9evYMOKHUu2rNmzaNOqXcu2rdu3cOPKnUu3rt27ePPq3cu3r9+/gAMLHky4sOHDiBMrXsy4sePHkCNLnky5suXLmDNr3sy5s+fPoEOLHk26tOnTqFOrXs26tevXsGPLnk27tu3buHPr3s27t+/fwIMLH068uPHjyJMrX868ufPn0KNLn069uvXr2LNr3869u/fv4MOL/x9Pvrz58+jTq1/Pvr379/Djy59Pv779+/jz69/Pv7///wAGKOCABBZo4IEIJqjgggw26OCDEEYo4YQUVmjhhRhmqOGGHHbo4YcghijiiCSWaOKJKKao4oostujiizDGKOOMNNZo44045qjjjjz26OOPQAYp5JBEFmnkkUgmqeSSTDbp5JNQRinllFRWaeWVWGap5ZZcdunll2CGKeaYZJZp5plopqnmmmy26eabcMYp55x01mnnnXjmqeeefPbp55+ABirooIQWauihiCaq6KKMNuroo5BGKumklFZq6aWYZqrpppx26umnoIYq6qiklmrqqaimquqqrLbq6quwxqgq66y01mrrrbjmquuuvPbq66/ABivssMQWa+yxyCar7LLMNuvss9BGK+201FZr7bXYZqvtttx26+234IYr7rjklmvuueimq+667Lbr7rvwxivvvPTWa++9+Oar77789uvvvwAHLPDABBds8MEIJ6zwwgw37PDDEEcs8cQUV2zxxRhnrPHGHHfs8ccghyzyyCSXbPLJKKes8sost+zyyzDHLPPMNNecVkAAOw==";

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

test("a sticker, a moving picture and a thumbnail are not taken", async () => {
  // A sticker: a few flat colours on nothing.
  const sticker = await sharp({ create: { width: 512, height: 512, channels: 4, background: "#00000000" } })
    .composite([{ input: await plain(300, 300).png().toBuffer(), left: 100, top: 100 }])
    .png()
    .toBuffer();
  await expect(makePicture(sticker)).rejects.toThrow("stickers");
  // A moving picture: a real two-frame GIF, 400 by 400, looping.
  const moving = Buffer.from(MOVING, "base64");
  expect((await sharp(moving, { animated: true }).metadata()).pages).toBe(2);
  await expect(makePicture(moving)).rejects.toThrow("moving");
  await expect(makePicture(await plain(120, 90).png().toBuffer())).rejects.toThrow("too small");
  // A photograph of a dark room is varied enough, even with a see-through corner.
  const grain = {
    width: 600,
    height: 600,
    channels: 3 as const,
    background: "#000000",
    noise: { type: "gaussian" as const, mean: 90, sigma: 40 },
  };
  const noise = await sharp({ create: grain }).ensureAlpha(0.9).png().toBuffer();
  await expect(makePicture(noise)).resolves.toBeTruthy();
});

test("no photograph of the demo is taken for an explicit one", async () => {
  const demo = new URL("../../web/public/demo/", import.meta.url);
  for (const name of readdirSync(demo).filter((n) => n.endsWith("-large.webp"))) {
    const { Porn = 1, Hentai = 1, Sexy = 1 } = await judge(readFileSync(new URL(name, demo)));
    expect([name, Porn + Hentai < 0.2, Sexy < 0.5]).toEqual([name, true, true]);
  }
}, 60_000);

test("a picture is kept in the folder, read back and dropped", async () => {
  const root = mkdtempSync(join(tmpdir(), "sutna-"));
  const pictures = folder(root);
  const id = "01900000-0000-7000-8000-0000000000ab";
  await pictures.put(id, await makePicture(await plain(400, 400).png().toBuffer()));
  expect((await pictures.get(id, "small"))?.type).toBe("image/webp");
  expect(readdirSync(join(root, "ab"))).toHaveLength(2);
  await pictures.drop([id]);
  expect(await pictures.get(id, "large")).toBeNull();
});
