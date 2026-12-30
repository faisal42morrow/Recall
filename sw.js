// Only for push nudges: no caching, so the site still updates on every visit.
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "CaReviser", { body: d.body || "", tag: "nudge", renotify: true }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => (w.length ? w[0].focus() : self.clients.openWindow("/"))));
});
