import { useSyncExternalStore } from "react";
import type { BaseLocationHook } from "wouter";

/** Pages behind a #, for a page that no server answers for: the demo, and the phone apps. */
const MOVED = "sutna:moved";
const listen = (hear: () => void) => {
  addEventListener("popstate", hear);
  addEventListener("hashchange", hear);
  addEventListener(MOVED, hear);
  return () => {
    removeEventListener("popstate", hear);
    removeEventListener("hashchange", hear);
    removeEventListener(MOVED, hear);
  };
};
const whole = () => location.hash.slice(1) || "/";
const path = () => whole().split("?")[0] as string;
const query = () => whole().split("?")[1] ?? "";

const go = (to: string, { replace = false, state = null }: { replace?: boolean; state?: unknown } = {}) => {
  history[replace ? "replaceState" : "pushState"](state, "", `#${to}`);
  dispatchEvent(new Event(MOVED));
};

export const useHash: BaseLocationHook = Object.assign(() => [useSyncExternalStore(listen, path), go] as [string, typeof go], {
  searchHook: () => useSyncExternalStore(listen, query),
  hrefs: (href: string) => `#${href}`,
});
