import { clientsClaim } from 'workbox-core';
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

const SEEN_CACHE_NAME = 'kp-seen-alerts-v1';
const SEEN_CACHE_KEY = '/__kp_seen_alerts';

self.skipWaiting();
clientsClaim();

// Precache static build assets injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST || []);

// Cache Google Fonts for crisp offline Arabic typography
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

async function queueSeenAlertId(alertId) {
  if (!alertId) return;
  try {
    const cache = await caches.open(SEEN_CACHE_NAME);
    const existingRes = await cache.match(SEEN_CACHE_KEY);
    const existing = existingRes ? await existingRes.json() : [];
    const list = Array.isArray(existing) ? existing : [];
    if (!list.includes(alertId)) {
      list.push(alertId);
      await cache.put(
        SEEN_CACHE_KEY,
        new Response(JSON.stringify(list.slice(-100)), {
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
  } catch {
    // Ignore cache errors gracefully
  }
}

// Handle interactive lock-screen / OS notification action buttons
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  const alertId = data.alertId || '';
  const action = event.action || 'open_app';

  notification.close();

  if (action === 'mark_seen') {
    event.waitUntil(
      (async () => {
        await queueSeenAlertId(alertId);
        const allClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of allClients) {
          client.postMessage({
            type: 'STOP_ALARM',
            alertId,
          });
          client.postMessage({
            type: 'ALERT_MARK_SEEN',
            alertId,
            seenAt: new Date().toISOString(),
          });
        }
      })()
    );
    return;
  }

  // Default or 'open_app' action: bring app to front & notify client which alert was tapped
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'ALERT_OPENED',
            alertId,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(data.url || '/');
      }
    })()
  );
});

// Support instant Web Push payloads from a server
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'مطبعة كريم', body: event.data.text() };
  }
  const title = payload.title || 'تنبيه عاجل - مطبعة كريم';
  const options = {
    body: payload.body || '',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: payload.alertId ? `kp-${payload.alertId}` : `kp-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [700, 180, 700, 180, 900, 180, 700],
    data: {
      alertId: payload.alertId || '',
      alertType: payload.alertType || 'income',
      url: payload.url || '/',
    },
    actions: [
      { action: 'mark_seen', title: '✓ إيقاف والتأكيد' },
      { action: 'open_app', title: 'فتح التطبيق' },
    ],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
