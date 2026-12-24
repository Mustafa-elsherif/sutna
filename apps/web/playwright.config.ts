import { defineConfig, devices } from "@playwright/test";

const ci = Boolean(process.env.CI);

/** Two things are looked at: the demo, with all of Sutna inside the page, and the page as the server
 * serves it, under its own policy. The demo is also opened as a phone and in the other engines. */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: 2,
  reporter: ci ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { locale: "ar-EG", timezoneId: "Africa/Cairo", trace: "retain-on-failure" },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome", locale: "ar-EG" } },
    { name: "phone", testMatch: /demo/, use: { ...devices["Pixel 7"], channel: "chrome", locale: "ar-EG" } },
    ...(process.env.EVERY_ENGINE
      ? [
          { name: "firefox", testMatch: /demo/, use: { ...devices["Desktop Firefox"], locale: "ar-EG" } },
          { name: "iphone", testMatch: /demo/, use: { ...devices["iPhone 15"], locale: "ar-EG" } },
        ]
      : []),
  ],
  webServer: [
    {
      command: "npx vite preview --mode demo --outDir dist-demo --port 4173 --strictPort",
      url: "http://localhost:4173/",
      reuseExistingServer: !ci,
    },
    { command: "node e2e/serve.ts", url: "http://localhost:4180/healthz", reuseExistingServer: !ci },
  ],
});
