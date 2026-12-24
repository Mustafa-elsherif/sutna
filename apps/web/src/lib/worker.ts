/** One file, and no other, may be run as a worker by this page. Its policy lets no script address
 * through that did not pass here, and this can be asked only once. */
export function vouch(only: string): string {
  if (typeof trustedTypes === "undefined") return only;
  const rules = trustedTypes.createPolicy("sutna", {
    createScriptURL(url) {
      if (url !== only) throw new TypeError(url);
      return url;
    },
  });
  return rules.createScriptURL(only);
}

/** Keep the page itself, so that it opens with no network. */
export function keepShell(): void {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
  addEventListener("load", () => {
    void navigator.serviceWorker.register(vouch("/sw.js")).catch(() => {});
  });
}
