import { Capacitor } from "@capacitor/core";

/** What a phone expects of an app and a page does not have to do: the back button. */
export async function settleOnPhone(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  document.documentElement.dataset.phone = Capacitor.getPlatform();
  const { App } = await import("@capacitor/app");
  await App.addListener("backButton", () => {
    const dialogs = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")];
    const top = dialogs.at(-1);
    if (top) top.dispatchEvent(new Event("cancel", { cancelable: true }));
    else if (location.hash === "" || location.hash === "#/") void App.exitApp();
    else history.back();
  });
}
