import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import type { AxeResults } from "axe-core";

const source = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/** axe-core, told to look at everything WCAG 2.2 asks for up to AA, and at its own good practice. */
export async function axe(page: Page): Promise<AxeResults> {
  await page.evaluate(source);
  // Posts far below are not laid out until one is near them, and until then they have no true size.
  await page.evaluate(() => {
    for (const post of document.querySelectorAll<HTMLElement>(".post")) post.style.contentVisibility = "visible";
  });
  return page.evaluate(() =>
    (window as unknown as { axe: typeof import("axe-core") }).axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    }),
  );
}
