/* LifeBridge Service Worker — Web Push only.
   Deliberately no fetch caching: the app is deployed frequently
   to GitHub Pages and a cache-first worker would serve stale
   builds. This worker exists so push notifications can arrive
   while the app/browser is closed.

   Received pushes are also recorded into IndexedDB so the
   reminder page can show a notification log inside the app
   (OS banners are easy to miss). Keep the db/store names and
   entry shape in sync with src/services/NotificationLog.ts. */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function recordPushLog(entry) {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('lifebridge-notification-log', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('entries', { keyPath: 'id' });
      };
      request.onerror = () => resolve();
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction('entries', 'readwrite');
          tx.objectStore('entries').put(entry);
          tx.oncomplete = () => {
            // Let any open app tab refresh its log immediately.
            try {
              const channel = new BroadcastChannel('lifebridge-notification-log');
              channel.postMessage('changed');
              channel.close();
            } catch (e) { /* older browser: page reloads log on focus */ }
            resolve();
          };
          tx.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      };
    } catch (e) {
      resolve();
    }
  });
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'LifeBridge', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'LifeBridge - リマインダー';
  const tag = data.tag || 'lifebridge-reminder';
  // Procedure pushes carry tag `<taskId>-<days>d`; derive the
  // deep link from it so tapping opens that task's checklist
  // even for payloads sent before the sender included params.
  // (Keep in sync with taskIdFromNotificationTag in
  // src/services/procedureDeepLink.ts.)
  let taskId = null;
  if (!tag.startsWith('sub-') && !tag.startsWith('lifebridge')) {
    const m = /^(.+?)(?:-\d+d|-catchup|-overdue3|-snooze)$/.exec(tag);
    if (m) taskId = m[1];
  }
  let url = data.url || '/dashboard';
  if (taskId && url === '/dashboard') {
    url = `/dashboard?task=${encodeURIComponent(taskId)}`;
  }
  const options = {
    body: data.body || '',
    icon: '/lb-logo.png',
    badge: '/notification-badge.png',
    tag,
    data: { url },
  };

  // Merge key matching the in-app local log entry for the same
  // delivery (tag + local day; see notificationDedupe.ts), so
  // the bell inbox shows one entry per event even when both the
  // local reminder and this push fired.
  const now = new Date();
  const mergeKey = `${options.tag}:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  event.waitUntil(
    self.registration.showNotification(title, options).then(
      () => recordPushLog({
        id: `push-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        at: new Date().toISOString(),
        kind: 'push',
        title,
        body: options.body,
        status: 'shown',
        mergeKey,
        ...(taskId ? { taskId } : {}),
      }),
      (err) => recordPushLog({
        id: `push-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        at: new Date().toISOString(),
        kind: 'push',
        title,
        body: options.body,
        status: 'failed',
        reason: '端末に通知を表示できませんでした',
        mergeKey,
        ...(taskId ? { taskId } : {}),
      }).then(() => { throw err; })
    )
  );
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
