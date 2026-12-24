import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

/** What a phone expects of an app and a page does not have to do: the back button, and a status bar
 * that can be read over either look. */
export async function settleOnPhone(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const root = document.documentElement;
  root.dataset.phone = Capacitor.getPlatform();
  const match = () =>
    void SystemBars.setStyle({ style: root.dataset.theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  match();
  new MutationObserver(match).observe(root, { attributeFilter: ["data-theme"] });

  const { App } = await import("@capacitor/app");
  await App.addListener("backButton", () => {
    const top = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
    if (top) top.dispatchEvent(new Event("cancel", { cancelable: true }));
    else if (location.hash === "" || location.hash === "#/") void App.exitApp();
    else history.back();
  });
}
