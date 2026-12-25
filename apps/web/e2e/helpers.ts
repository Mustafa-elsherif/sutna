import { expect, type Page } from "@playwright/test";
import { axe } from "./axe.ts";
import { DEMO } from "./places.ts";

// Safari does not know one word of the viewport that Chrome does, and it finds the demo's few seconds
// of opening a database too long a wait for the typeface.
const HARMLESS = /^Viewport argument key "interactive-widget"|preloaded using link preload but not used/;

/** Everything a browser may grumble about while a page is used. */
export function grumbles(page: Page): string[] {
  const heard: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !HARMLESS.test(m.text()) && heard.push(m.text()));
  page.on("pageerror", (e) => heard.push(String(e)));
  return heard;
}

/** Open the demo and come in as one of its people. */
export async function enter(page: Page, name: string, at = DEMO): Promise<void> {
  await page.goto(at);
  await choose(page, name);
}

async function choose(page: Page, name: string): Promise<void> {
  const cast = page.locator(".cast");
  await expect(cast.getByRole("button").first()).toBeVisible({ timeout: 45_000 });
  const one = cast.getByRole("button").filter({ hasText: new RegExp(name) });
  if ((await one.count()) === 0) await cast.locator(".rest").click();
  await one.click();
  await expect(page.locator(".post").first()).toBeVisible();
}

/** All that was asked for has come, and nothing is still moving. */
export async function still(page: Page): Promise<void> {
  await expect(page.locator(".bone, .spin")).toHaveCount(0);
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity),
  );
}

export async function go(page: Page, path: string): Promise<void> {
  await page.evaluate((to) => (location.hash = to), path);
  await still(page);
}

/** Out by the door of the demo, and in again as another. What was written stays. */
export async function comeInAs(page: Page, name: string): Promise<void> {
  await go(page, "/settings");
  await page.getByRole("button", { name: "الدخول بحساب آخر" }).click();
  await choose(page, name);
}

/** Nothing may be wider than the screen. */
export async function fits(page: Page): Promise<void> {
  const over = await page.evaluate(() => {
    const wide = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= wide) return [];
    return [...document.querySelectorAll("body *")]
      .filter((e) => e.getBoundingClientRect().right > wide + 1 || e.getBoundingClientRect().left < -1)
      .slice(0, 5)
      .map((e) => `${e.tagName}.${e.className}`);
  });
  expect.soft(over, page.url()).toEqual([]);
}

/** WCAG 2.2 AA, as far as a machine can tell. The screen is made as long as the page for it: a bar
 * that floats over a button is no fault when scrolling moves the button out from under it. */
export async function reachable(page: Page): Promise<void> {
  const screen = page.viewportSize() ?? { width: 390, height: 844 };
  const long = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: screen.width, height: Math.max(screen.height, long) });
  await still(page);
  const { violations } = await axe(page);
  await page.setViewportSize(screen);
  expect
    .soft(
      violations.map(
        (v) =>
          `${v.id}: ${v.nodes.map((n) => `${n.html.slice(0, 120)} (${n.failureSummary?.split("\n").slice(1).join(";")})`).join(" | ")}`,
      ),
      page.url(),
    )
    .toEqual([]);
}
