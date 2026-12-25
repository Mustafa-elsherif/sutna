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

test("an insult cannot be sent: the button stays shut until it is gone", async ({ page }) => {
  await enter(page, "نور حسام");
  await page.getByRole("button", { name: /شارك شيئًا مع زملائك يا نور/ }).click();
  const box = page.getByRole("dialog");
  const words = box.getByRole("textbox", { name: "منشور" });
  const post = box.getByRole("button", { name: "نشر" });
  for (const rude of ["انت غبي", "يا 7مار", "هضربك", "you are s t u p i d", "رقمي 01012345678"]) {
    await words.fill(rude);
    await expect(box.locator(".held"), rude).toBeVisible();
    await expect(post, rude).toBeDisabled();
  }
  await words.fill("سؤال: كلب ضائع عند البوابة، من صاحبه يا عبد الله؟");
  await expect(box.locator(".held")).toHaveCount(0);
  await expect(post).toBeEnabled();
  await page.keyboard.press("Escape");

  // The same where one answers, in a comment and in a message.
  await go(page, "/messages");
  await page.locator(".chat-row").first().click();
  await page.getByRole("textbox", { name: "رسالة" }).fill("يا حيوان");
  await expect(page.getByRole("button", { name: "إرسال" })).toBeDisabled();
});

test("a story is told, seen, and answered in a message", async ({ page }) => {
  await enter(page, "نور حسام");
  await page.getByRole("button", { name: "قصة جديدة" }).click();
  const box = page.getByRole("dialog");
  await box.getByRole("textbox", { name: "نص القصة" }).fill("من يذاكر معي الليلة؟");
  await box.getByRole("button", { name: "فيروزي" }).click();
  await box.getByRole("button", { name: "نشر" }).click();
  await expect(box).toBeHidden();

  await comeInAs(page, "عمر");
  await page.locator("button.ring").filter({ hasText: "نور" }).click();
  const story = page.locator(".story-view");
  for (let i = 0; i < 4 && !(await story.getByText("من يذاكر معي الليلة؟").isVisible()); i++)
    await story.getByRole("button", { name: "التالية" }).click();
  await expect(story.getByText("من يذاكر معي الليلة؟")).toBeVisible();
  await story.getByRole("button", { name: "إيقاف" }).click();
  await reachable(page);
  await story.getByRole("textbox", { name: "رد" }).fill("أنا في المكتبة");
  await story.getByRole("button", { name: "إرسال" }).click();
  await expect(page.getByText("أُرسل", { exact: true })).toBeVisible();

  await comeInAs(page, "نور");
  await page.getByRole("button", { name: "قصتك" }).click();
  const mine = page.locator(".story-view");
  for (let i = 0; i < 4 && !(await mine.getByText("من يذاكر معي الليلة؟").isVisible()); i++)
    await mine.getByRole("button", { name: "التالية" }).click();
  await expect(mine.locator(".story-seen")).toContainText("شاهدها 1");
  await page.keyboard.press("Escape");
  await go(page, "/messages");
  await page.locator(".chat-row").filter({ hasText: "عمر" }).first().click();
  await expect(page.locator(".story-quote")).toContainText("من يذاكر معي الليلة؟");
});

test("a private account opens only to those it lets in", async ({ page }) => {
  await enter(page, "نور حسام");
  await go(page, "/explore?q=" + encodeURIComponent("سلمى"));
  await page.locator(".person-row").filter({ hasText: "سلمى" }).getByRole("link").first().click();
  await still(page);
  await expect(page.getByText("هذا حساب خاص")).toBeVisible();
  await page.locator(".profile-acts").getByRole("button", { name: "متابعة" }).click();
  await expect(page.locator(".profile-acts").getByRole("button", { name: "أُرسل الطلب" })).toBeVisible();

  await comeInAs(page, "سلمى");
  await go(page, "/notices");
  await page.getByRole("button", { name: "قبول" }).click();

  await comeInAs(page, "نور");
  await go(page, "/notices");
  await expect(page.locator("#main")).toContainText("قبل طلب متابعتك");
});

test("only a moderator sees who is behind an account", async ({ page }) => {
  await enter(page, "نور حسام");
  await go(page, "/desk");
  await expect(page.locator("#main")).not.toContainText("@example.edu");
  await comeInAs(page, "منة");
  await go(page, "/desk");
  await expect(page.locator(".who-is").first()).toContainText("@example.edu");
  await page.getByRole("tab", { name: "المستخدمون" }).click();
  await page.getByRole("searchbox").fill("omar");
  await expect(page.locator(".member").first()).toContainText("@example.edu");
  await page.getByRole("tab", { name: "السجل" }).click();
  await expect(page.locator(".book-line").first()).toContainText("اطّلع على بيانات الأعضاء");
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
  "/events",
  "/memories",
  "/messages",
  "/notices",
  "/explore",
  "/me/edit",
  "/card",
  "/settings",
  "/settings/notices",
  "/settings/privacy",
  "/settings/close",
  "/settings/data",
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
      ["/events", "a[href*='/events/']"],
      ["/messages", "a[href*='/messages/']"],
      ["/explore", ".tiles a"],
      ["/explore", "a[href*='/people/']"],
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
