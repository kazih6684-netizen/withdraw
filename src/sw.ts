import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

interface SWNotificationClient {
  url: string;
  focus?: () => Promise<unknown>;
  navigate?: (url: string) => Promise<unknown>;
}

interface SWPushEvent {
  data?: {
    json: () => Record<string, unknown>;
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWNotificationClickEvent {
  notification: Notification & { data?: { url?: string } };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWExtendableEvent {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWMessageEvent {
  data?: { type?: string };
}

declare global {
  interface Window {
    __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
  }
}

const swSelf = globalThis as unknown as {
  skipWaiting: () => Promise<void>;
  clients: {
    matchAll: (options?: {
      type?: 'window' | 'all' | 'worker' | 'sharedworker';
      includeUncontrolled?: boolean;
    }) => Promise<SWNotificationClient[]>;
    openWindow: (url: string) => Promise<unknown>;
  };
  registration: ServiceWorkerRegistration;
  addEventListener: (type: string, listener: (event: any) => void) => void;
};

swSelf.skipWaiting();
clientsClaim();

try {
  cleanupOutdatedCaches();
  precacheAndRoute(self.__WB_MANIFEST);
} catch (err) {
  console.warn('Service Worker precache skipped:', err);
}

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

swSelf.addEventListener('activate', (event: SWExtendableEvent) => {
  event.waitUntil(Promise.resolve());
});

swSelf.addEventListener('message', (event: SWMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void swSelf.skipWaiting();
  }
});

swSelf.addEventListener('push', (event: SWPushEvent) => {
  let payload: {
    title?: string;
    body?: string;
    icon?: string;
    badge?: string;
    tag?: string;
    url?: string;
  } = {};

  if (event.data) {
    try {
      payload = event.data.json() as typeof payload;
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const rawTitle = typeof payload.title === 'string' ? payload.title.trim() : '';
  const title = rawTitle
    ? rawTitle.toLowerCase().includes('unity earning')
      ? rawTitle
      : `Unity Earning · ${rawTitle}`
    : 'Unity Earning · New Update';

  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim()
      : 'You have a new update waiting in Unity Earning.';

  const icon =
    typeof payload.icon === 'string' && payload.icon.trim()
      ? payload.icon.trim()
      : '/pwa-192x192.png';

  const badge =
    typeof payload.badge === 'string' && payload.badge.trim()
      ? payload.badge.trim()
      : '/pwa-192x192.png';

  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim()
      : `unity-earning-${Date.now()}`;

  const targetUrl =
    typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/';

  const options = {
    body,
    icon,
    badge,
    tag,
    vibrate: [200, 100, 200],
    renotify: true,
    requireInteraction: false,
    data: { url: targetUrl },
  } as NotificationOptions;

  event.waitUntil(swSelf.registration.showNotification(title, options));
});

swSelf.addEventListener('notificationclick', (event: SWNotificationClickEvent) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/';

  event.waitUntil(
    swSelf.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.focus) {
            return client.focus();
          }
        }
        return swSelf.clients.openWindow(targetUrl);
      })
  );
});
