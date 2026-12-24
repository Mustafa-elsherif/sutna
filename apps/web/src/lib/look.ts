import { memory } from "./say.ts";

export type Look = "light" | "dark" | "auto";
const KEY = "sutna.look";
const night = matchMedia("(prefers-color-scheme: dark)");

export const lookNow = (): Look => (memory.read(KEY) as Look | null) ?? "auto";
const put = () => {
  const look = lookNow();
  const dark = look === "dark" || (look === "auto" && night.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1e1625" : "#ffffff");
};
export const wear = (look: Look): void => {
  memory.write(KEY, look === "auto" ? null : look);
  put();
};
export const watchLook = (): void => {
  put();
  night.addEventListener("change", put);
};
