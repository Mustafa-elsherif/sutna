import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { grumbles, reachable, still } from "./helpers.ts";
import { NEWCOMER, SITE } from "./places.ts";

/** Come in at the real server, which gives a cookie that no script can read. */
async function sign(page: Page, person: string): Promise<void> {
  await page.goto(SITE);
  await page.evaluate(
    (who) =>
      fetch("/api/session/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: who }),
      }),
    person,
  );
}
const NOUR = "00000000-0000-7000-8000-000000000100";
const HALA = "00000000-0000-7000-8000-000000000101";

test("the page lives by its own policy, on every page", async ({ page }) => {
  const heard = grumbles(page);
  await sign(page, NOUR);
  for (const path of [
    "/",
    "/rooms",
    "/events",
    "/memories",
    "/messages",
    "/notices",
    "/explore",
    "/card",
    "/settings",
    "/me/edit",
  ]) {
    await page.goto(SITE + path);
    await still(page);
    await expect(page.locator("h1").first()).toBeAttached();
  }
  expect(heard).toEqual([]);
  const cookie = (await page.context().cookies()).find((c) => c.name.includes("sutna"));
  expect(cookie).toMatchObject({ name: "__Host-sutna", httpOnly: true, secure: true, sameSite: "Lax" });
  // A script that comes from what someone wrote would have to pass here.
  const refused = await page.evaluate(() => {
    try {
      document.body.innerHTML = "<img src=x onerror=alert(1)>";
      return "taken";
    } catch (e) {
      return (e as Error).name;
    }
  });
  expect(refused).toBe("TypeError");
});

test("a message arrives while the other is looking, and its writer sees that it was read", async ({ browser }) => {
  const [here, there] = [await browser.newContext({ locale: "ar-EG" }), await browser.newContext({ locale: "ar-EG" })];
  const [nour, hala] = [await here.newPage(), await there.newPage()];
  await sign(nour, NOUR);
  await sign(hala, HALA);
  const chat = await nour.evaluate(
    async (who) =>
      (
        await fetch("/api/chats", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ people: [who] }),
        })
      ).json(),
    HALA,
  );
  await Promise.all([nour.goto(`${SITE}/messages/${chat.id}`), hala.goto(`${SITE}/messages/${chat.id}`)]);
  await Promise.all([still(nour), still(hala)]);
  const words = `تأكد موعد المناقشة ${Date.now()}`;
  const box = nour.getByRole("textbox", { name: "رسالة" });
  await box.pressSequentially(words.slice(0, 6));
  await expect(hala.getByText("يكتب الآن…")).toBeVisible();
  await box.fill(words);
  await box.press("Enter");
  await expect(hala.locator(".said").filter({ hasText: words })).toBeVisible();
  await expect(nour.locator(".talk-chat")).toContainText("تمت القراءة");
  await here.close();
  await there.close();
});

test("someone new says who they are, and then the university is there", async ({ page }) => {
  await sign(page, NEWCOMER);
  await page.goto(SITE);
  await expect(page.getByRole("heading", { name: "أهلًا بك. لنتعارف." })).toBeVisible();
  await reachable(page);
  await expect(page.getByLabel(/اسمك كما ينادونك/)).toHaveValue("Mariam Nabil Fahmy");
  await page.getByLabel(/اسمك كما ينادونك/).fill("مريم نبيل");
  await page.getByLabel(/البرنامج/).selectOption({ index: 1 });
  await page.getByRole("button", { name: "متابعة" }).click();

  await expect(page.getByRole("heading", { name: "أضف صورتك يا مريم" })).toBeVisible();
  await reachable(page);
  const photo = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#257988" } })
    .jpeg()
    .toBuffer();
  await page.locator("input[type=file]").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.getByRole("button", { name: "جيدة، تابع" }).click();

  await expect(page.getByRole("heading", { name: "ابدأ من هنا" })).toBeVisible();
  await still(page);
  await reachable(page);
  await page.getByRole("button", { name: "انضم" }).first().click();
  await page.getByRole("button", { name: "هيا بنا" }).click();
  await expect(page.getByRole("button", { name: /شارك شيئًا مع زملائك يا مريم/ })).toBeVisible();
  await page.goto(`${SITE}/people/${NEWCOMER}`);
  await expect(page.locator("#main")).toContainText("مريم نبيل");
  // The photo is behind the same door as the rest.
  const src = await page.locator("#main .avatar img").first().getAttribute("src");
  expect((await page.request.get(SITE + src)).headers()["content-type"]).toBe("image/webp");
  expect((await fetch(SITE + src)).status).toBe(401);
});

test("with no network the page still opens, and says so", async ({ page, context }) => {
  await sign(page, NOUR);
  await page.goto(SITE);
  await still(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await still(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#root")).not.toBeEmpty();
  await expect(page.getByRole("button", { name: "حاول مرة أخرى" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "حاول مرة أخرى" }).click();
  await expect(page.locator(".post").first()).toBeVisible();
});

test("whoever goes out leaves nothing behind", async ({ page, context }) => {
  await sign(page, NOUR);
  await page.goto(`${SITE}/settings`);
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(page.locator(".welcome")).toBeVisible();
  expect((await context.cookies()).filter((c) => c.name.includes("sutna"))).toEqual([]);
  await page.goBack();
  await expect(page.locator(".welcome")).toBeVisible();
});
