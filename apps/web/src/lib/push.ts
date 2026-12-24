import { ask } from "./api.ts";

/** Being called when Sutna is closed. A browser asks its own service for an address, and gives it
 * to us; what is sent there can only be read by this browser. */
export const canBeCalled = (): boolean =>
  !__DEMO__ && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const bytes = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

export async function isCalled(): Promise<boolean> {
  if (!canBeCalled() || Notification.permission !== "granted") return false;
  const worker = await navigator.serviceWorker.getRegistration();
  return Boolean(await worker?.pushManager.getSubscription());
}

/** Returns false when the person, or their browser, says no. */
export async function callMe(): Promise<boolean> {
  const { key } = await ask<{ key: string | null }>("GET", "/pushes");
  if (!key || (await Notification.requestPermission()) !== "granted") return false;
  const worker = await navigator.serviceWorker.ready;
  const given = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  const { endpoint, keys } = given.toJSON();
  await ask("PUT", "/pushes", { endpoint, keys });
  return true;
}

export async function doNotCall(): Promise<void> {
  const worker = await navigator.serviceWorker.getRegistration();
  const given = await worker?.pushManager.getSubscription();
  if (!given) return;
  await ask("DELETE", "/pushes", { endpoint: given.endpoint });
  await given.unsubscribe();
}
