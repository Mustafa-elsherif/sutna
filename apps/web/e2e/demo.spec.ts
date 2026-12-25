import { expect, test } from "@playwright/test";
import { comeInAs, enter, fits, go, grumbles, reachable, still } from "./helpers.ts";

test("someone writes, asks for votes, and takes it down again", async ({ page }) => {
  const heard = grumbles(page);
  await enter(page, "نور حسام");
  await page.getByRole("button", { name: /شارك شيئًا مع زملائك يا نور/ }).click();
  const box = page.getByRole("dialog");
  await box.getByRole("textbox", { name: "منشور" }).fill("متى نبدأ المراجعة؟ #مراجعة");
  await box.getByRole("button", { name: "تصويت" }).click();
  await box.getByLabel("الخيار 1").fill("الجمعة");
  await box.getByLabel("الخيار 2").fill("السبت");
  await box.getByRole("button", { name: "نشر" }).click();
  await expect(box).toBeHidden();

  const mine = page.locator("article").filter({ hasText: "متى نبدأ المراجعة؟" });
  await expect(mine).toBeVisible();
  await mine.getByRole("button", { name: "الجمعة" }).click();
  await expect(mine.locator(".choice.mine")).toContainText("100%");
  await expect(mine.getByRole("link", { name: "#مراجعة" })).toBeVisible();

  page.on("dialog", (d) => void d.accept());
  await mine.getByRole("button", { name: "خيارات" }).click();
  await page.getByRole("button", { name: "حذف" }).click();
  await expect(mine).toHaveCount(0);
  expect(heard).toEqual([]);
});

test("a question without a name shows none, not even to a moderator", async ({ page }) => {
  await enter(page, "نور حسام");
  await page.getByRole("button", { name: "اطرح سؤالًا" }).click();
  const box = page.getByRole("dialog");
  await box.getByRole("textbox", { name: "سؤال" }).fill("هل يمكنني تغيير البرنامج بعد سنتين؟");
  await box.getByRole("switch", { name: /اسأل دون ذكر اسمك/ }).click();
  await box.getByRole("button", { name: "نشر" }).click();
  await expect(box).toBeHidden();

  await comeInAs(page, "منة");
  await page.getByRole("tab", { name: "الجامعة كلها" }).click();
  const asked = page.locator("article").filter({ hasText: "تغيير البرنامج بعد سنتين" });
  await expect(asked).toContainText("أحد أفراد الجامعة");
  await expect(asked).not.toContainText("نور");
  await expect(asked.locator("a[href*='/people/']")).toHaveCount(0);
});

test("a comment that names someone reaches them", async ({ page }) => {
  await enter(page, "نور حسام");
  await page.locator("article").first().getByRole("button", { name: "تعليق" }).click();
  const words = page.getByRole("textbox", { name: "تعليق" });
  await words.pressSequentially("انظري إلى هذا يا @هالة");
  await page.locator(".picks button").first().click();
  await expect(words).toHaveValue(/@د\. هالة/);
  await words.press("End");
  await words.pressSequentially("ما رأيك؟");
  await page.getByRole("button", { name: "إرسال", exact: true }).last().click();
  await expect(page.locator(".remarks").getByRole("link", { name: /@د\. هالة/ })).toBeVisible();

  await comeInAs(page, "هالة");
  await go(page, "/notices");
  await page.locator("#main").getByText("ما رأيك؟").click();
  await expect(page.locator(".remarks")).toContainText("ما رأيك؟");
});

test("a turn in someone's office hours is taken, and only the two know whose it is", async ({ page }) => {
  await enter(page, "لينا");
  await go(page, "/campus/hours");
  const hala = page.locator(".hours").filter({ hasText: "هالة" }).first();
  await hala.getByRole("button", { name: "11:00" }).click();
  await hala.getByRole("textbox", { name: "موضوع اللقاء" }).fill("كيف أختار البرنامج؟");
  await hala.getByRole("button", { name: /احجز/ }).click();
  await expect(page.locator(".hours").filter({ hasText: "موعدك 11:00" })).toBeVisible();

  await comeInAs(page, "آدم");
  await go(page, "/campus/hours");
  const seen = page.locator(".hours").filter({ hasText: "هالة" }).first();
  await expect(seen.getByRole("button", { name: "11:00" })).toBeDisabled();
  await expect(page.locator("#main")).not.toContainText("لينا");

  await comeInAs(page, "هالة");
  await go(page, "/campus/hours");
  await expect(page.locator(".hours").first()).toContainText("كيف أختار البرنامج؟");
});

test("both languages, and the page turns with them", async ({ page }) => {
  await enter(page, "نور حسام");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await go(page, "/settings");
  await page.getByText("English", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("Switch account")).toBeVisible();
});

test("the keyboard alone is enough", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has none");
  await enter(page, "نور حسام");
  await page.locator("body").press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  // Into the composer and out of it, and back to where one was.
  const write = page.getByRole("button", { name: /شارك شيئًا مع زملائك يا نور/ });
  await write.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "منشور" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(write).toBeFocused();
});

const PAGES = [
  "/",
  "/rooms",
  "/campus",
  "/campus/events",
  "/campus/hours",
  "/campus/rides",
  "/campus/lost",
  "/campus/teams",
  "/memories",
  "/messages",
  "/notices",
  "/search",
  "/me/edit",
  "/card",
  "/settings",
  "/settings/notices",
  "/settings/privacy",
  "/settings/sessions",
  "/settings/blocked",
  "/desk",
  "/about",
  "/nowhere",
];
for (const [language, look] of [
  ["ar", "light"],
  ["en", "dark"],
] as const) {
  test(`every page fits its screen and can be used by everyone, in ${language} and ${look}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript(
      ([l, k]) => {
        localStorage.setItem("sutna.language", l as string);
        localStorage.setItem("sutna.look", k as string);
      },
      [language, look],
    );
    const heard = grumbles(page);
    await enter(page, language === "ar" ? "منة" : "Menna");
    for (const path of PAGES) {
      await go(page, path);
      await fits(page);
      await reachable(page);
    }
    // Then one of each thing that a list leads to.
    for (const [list, one] of [
      ["/", ".post-when a"],
      ["/rooms", ".room-tile, .room-row"],
      ["/campus/events", "a[href*='/events/']"],
      ["/memories", "a[href*='/letters/']"],
      ["/messages", "a[href*='/messages/']"],
      ["/search", "a[href*='/people/']"],
    ] as const) {
      await go(page, list);
      await page.locator("#main").locator(one).first().click();
      await still(page);
      await fits(page);
      await reachable(page);
    }
    expect(heard).toEqual([]);
  });
}

for (const width of [320, 768, 1024]) {
  test(`nothing is wider than a screen of ${width}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "one screen is enough for it");
    await page.setViewportSize({ width, height: 800 });
    await enter(page, "نور حسام");
    for (const path of PAGES) {
      await go(page, path);
      await fits(page);
    }
  });
}
