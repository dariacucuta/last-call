// The service worker: a small script the browser keeps running in the
// background, even when the app's tab is closed. We use it for push:
//   1. "push" event: the server sent a message -> show a notification
//   2. "notificationclick" event: the user clicked it -> open the app
// (Plain JavaScript, not React: it runs outside the page.)

// Activate a new version of this file right away
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  // The server sends JSON: { title, body, url, tag }
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  // waitUntil keeps the service worker alive until the notification is shown
  event.waitUntil(
    self.registration.showNotification(data.title || 'Last Call 🥑', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data.tag,          // same tag = replace the older notification
      data: { url: data.url || '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil((async () => {
    // If the app is already open in a tab, reuse that tab
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin)) {
        await client.focus();
        try {
          await client.navigate(url);
          return;
        } catch {
          break; // could not navigate that tab: open a new one below
        }
      }
    }
    await self.clients.openWindow(url);
  })());
});
