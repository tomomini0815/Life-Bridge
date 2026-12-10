/* LifeBridge Service Worker — Web Push only.
   Deliberately no fetch caching: the app is deployed frequently
   to GitHub Pages and a cache-first worker would serve stale
   builds. This worker exists so push notifications can arrive
   while the app/browser is closed. */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'LifeBridge', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'LifeBridge - リマインダー';
  const options = {
    body: data.body || '',
    icon: '/lb-logo.png',
    badge: '/lb-logo.png',
    tag: data.tag || 'lifebridge-reminder',
    data: { url: data.url || '/dashboard' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(url).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});
