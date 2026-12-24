// The pictures in the README, taken from the demo itself: npm run demo -w apps/web, then
// node apps/web/scripts/pictures.mjs. They need Chrome.
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { preview } from "vite";

const web = new URL("..", import.meta.url).pathname;
const out = new URL("../../../docs/pictures/", import.meta.url).pathname;
const server = await preview({
  root: web,
  mode: "demo",
  build: { outDir: "dist-demo" },
  preview: { port: 4179 },
  logLevel: "error",
});
const browser = await chromium.launch({ channel: "chrome" });

async function visit(options, language, paths) {
  const context = await browser.newContext({
    timezoneId: "Africa/Cairo",
    locale: language === "ar" ? "ar-EG" : "en-GB",
    ...options,
  });
  const page = await context.newPage();
  await page.goto("http://localhost:4179/");
  await page.locator(".cast button").first().waitFor({ timeout: 45_000 });
  if (language === "en" && (await page.locator(".welcome-language").innerText()) === "English")
    await page.locator(".welcome-language").click();
  await page.locator(".cast button").first().click();
  await page.locator(".post").first().waitFor();
  const shots = [];
  for (const path of paths) {
    await page.goto(`http://localhost:4179/#${path}`);
    await page
      .locator(".bone, .spin")
      .first()
      .waitFor({ state: "detached" })
      .catch(() => {});
    await page.waitForTimeout(900);
    shots.push(await page.screenshot());
  }
  await context.close();
  return shots;
}

const [W, H, SCALE, GAP] = [390, 844, 2, 44];
const rounded = (shot, w, h, r) =>
  sharp(shot)
    .composite([
      {
        input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}"/></svg>`),
        blend: "dest-in",
      },
      {
        input: Buffer.from(
          `<svg width="${w}" height="${h}"><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="${r - 1}" fill="none" stroke="#58286e" stroke-opacity=".28" stroke-width="3"/></svg>`,
        ),
      },
    ])
    .png()
    .toBuffer();

const phones = await visit(
  { viewport: { width: W, height: H }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, colorScheme: "light" },
  "ar",
  ["/", "/memories/2028", "/campus/hours"],
);
// Room for a phone's own bar at the top and its line at the foot, in the colours beside them.
const TOP = 34 * SCALE;
const FOOT = 16 * SCALE;
const [w, h] = [W * SCALE, H * SCALE + TOP + FOOT];
async function framed(shot) {
  const at = async (top) => {
    const { data } = await sharp(shot)
      .extract({ left: 4, top, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { r: data[0], g: data[1], b: data[2] };
  };
  const tall = await sharp(shot)
    .extend({ top: TOP, background: await at(4) })
    .png()
    .toBuffer();
  return rounded(
    await sharp(tall)
      .extend({ bottom: FOOT, background: await at(H * SCALE - 4) })
      .png()
      .toBuffer(),
    w,
    h,
    96,
  );
}
const row = await sharp({
  create: { width: phones.length * w + (phones.length - 1) * GAP * SCALE, height: h, channels: 4, background: "#0000" },
})
  .composite(
    // The first page stands on the right, as Arabic reads.
    await Promise.all(
      phones.toReversed().map(async (shot, i) => ({ input: await framed(shot), left: i * (w + GAP * SCALE), top: 0 })),
    ),
  )
  .png()
  .toBuffer();
await sharp(row).resize({ width: 1800 }).webp({ quality: 84 }).toFile(`${out}phones.webp`);

const [wide] = await visit({ viewport: { width: 1360, height: 850 }, deviceScaleFactor: 1.5, colorScheme: "dark" }, "en", ["/"]);
await sharp(await rounded(wide, 2040, 1275, 26))
  .webp({ quality: 84 })
  .toFile(`${out}wide.webp`);

await browser.close();
await server.close();
