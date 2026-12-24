/** Only this file may be run as a worker over our pages, whoever asks. The page's policy lets no
 * script address through that did not pass here. */
const only =
  typeof trustedTypes === "undefined"
    ? null
    : trustedTypes.createPolicy("sutna", {
        createScriptURL: (url) => {
          if (url !== "/sw.js") throw new TypeError(url);
          return url;
        },
      });

/** Keep the page itself, so that it opens with no network. */
export function keepShell(): void {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
  addEventListener("load", () => {
    void navigator.serviceWorker.register(only?.createScriptURL("/sw.js") ?? "/sw.js").catch(() => {});
  });
}
