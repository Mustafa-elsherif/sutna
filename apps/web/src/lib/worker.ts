let policy: ScriptURLPolicy | null = null;

/** Only scripts that were built with this page may be run as its workers: a file of ours, by its name.
 * The page's own policy lets no script address through that did not pass here. */
export function vouch(url: string): string {
  if (typeof trustedTypes === "undefined") return url;
  policy ??= trustedTypes.createPolicy("sutna", {
    createScriptURL(asked) {
      const { origin, pathname } = new URL(asked, location.href);
      if (origin !== location.origin || !/\/(assets\/[\w.-]+|sw)\.js$/.test(pathname)) throw new TypeError(asked);
      return asked;
    },
  });
  return policy.createScriptURL(url);
}

/** Keep the page itself, so that it opens with no network. */
export function keepShell(): void {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
  addEventListener("load", () => {
    void navigator.serviceWorker.register(vouch("/sw.js")).catch(() => {});
  });
}
