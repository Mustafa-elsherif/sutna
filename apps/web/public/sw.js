/* Keeps the page itself, so that it opens with no network, and shows what Sutna calls about. What
   people wrote is never kept here: it is asked for each time, from a server that knows who asks. */

const SHELL = "sutna-shell-1";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((kept) => kept.add("/")));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== SHELL) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api") ||
    url.pathname.startsWith("/auth")
  )
    return;

  if (request.mode === "navigate") {
    // The newest page when there is a network, and the last one when there is none.
    event.respondWith(
      fetch(request)
        .then((answer) => {
          if (answer.ok) {
            const copy = answer.clone();
            event.waitUntil(caches.open(SHELL).then((kept) => kept.put("/", copy)));
          }
          return answer;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }
  if (/^\/(assets|fonts|icons|brand|welcome)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (held) =>
          held ??
          fetch(request).then((answer) => {
            if (answer.ok) {
              const copy = answer.clone();
              event.waitUntil(caches.open(SHELL).then((kept) => kept.put(request, copy)));
            }
            return answer;
          }),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  const { title, body, path, tag } = event.data?.json() ?? {};
  if (!title) return;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      data: { path },
      icon: "/icons/icon-192.png",
      badge: "/icons/badge.png",
      dir: "auto",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path ?? "/";
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(path);
      await open.focus();
      return open.navigate(path);
    })(),
  );
});
