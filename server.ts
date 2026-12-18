import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import type { Request, Response } from 'express';
import * as webpush from 'web-push';
import type { PushSubscription as WebPushSubscription } from 'web-push';
import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
} from 'firebase/firestore';

interface FirebaseConfigFile {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
}

interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  role: 'admin' | 'member';
  memberId: string;
  memberName: string;
  updatedAt: number;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;

const firebaseApp = initializeApp(firebaseConfig);
const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
  : getFirestore(firebaseApp);

let vapidInitPromise: Promise<{ publicKey: string; privateKey: string; subject: string }> | null =
  null;

let logoCache: {
  fetchedAt: number;
  version: string;
  buffer: Buffer | null;
  mimeType: string;
} = {
  fetchedAt: 0,
  version: 'default',
  buffer: null,
  mimeType: 'image/png',
};

function readFallbackLogo(): Buffer | null {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'pwa-192x192.png'),
    path.resolve(process.cwd(), 'dist', 'pwa-192x192.png'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
  }
  return null;
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
}

function isValidPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeUrlPath(value: unknown): string {
  if (typeof value !== 'string') return '/';
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed.slice(0, 200);
}

function formatUnityPushTitle(rawTitle: string): string {
  const clean = rawTitle.trim();
  if (!clean) return 'Unity Earning · New Notification';
  if (clean.toLowerCase().includes('unity earning')) return clean;
  return `Unity Earning · ${clean}`;
}

async function ensureVapidConfig(): Promise<{
  publicKey: string;
  privateKey: string;
  subject: string;
}> {
  if (vapidInitPromise) return vapidInitPromise;

  vapidInitPromise = (async () => {
    const subject =
      process.env.VAPID_SUBJECT && process.env.VAPID_SUBJECT.trim()
        ? process.env.VAPID_SUBJECT.trim()
        : 'mailto:notifications@unityearning.app';

    const envPublic = process.env.VAPID_PUBLIC_KEY?.trim() || '';
    const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim() || '';

    if (envPublic && envPrivate) {
      webpush.setVapidDetails(subject, envPublic, envPrivate);
      return { publicKey: envPublic, privateKey: envPrivate, subject };
    }

    const pushConfigRef = doc(db, 'settings', 'pushConfig');
    const existingSnap = await getDoc(pushConfigRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as { publicKey?: string; privateKey?: string };
      if (data.publicKey && data.privateKey) {
        webpush.setVapidDetails(subject, data.publicKey, data.privateKey);
        return { publicKey: data.publicKey, privateKey: data.privateKey, subject };
      }
    }

    const generated = webpush.generateVAPIDKeys();
    await setDoc(
      pushConfigRef,
      {
        publicKey: generated.publicKey,
        privateKey: generated.privateKey,
        createdAt: Date.now(),
      },
      { merge: true }
    );

    webpush.setVapidDetails(subject, generated.publicKey, generated.privateKey);
    return { publicKey: generated.publicKey, privateKey: generated.privateKey, subject };
  })();

  try {
    return await vapidInitPromise;
  } catch (err) {
    vapidInitPromise = null;
    throw err;
  }
}

async function getBrandLogo(): Promise<{
  version: string;
  buffer: Buffer | null;
  mimeType: string;
}> {
  const now = Date.now();
  if (now - logoCache.fetchedAt < 30_000 && logoCache.buffer) {
    return {
      version: logoCache.version,
      buffer: logoCache.buffer,
      mimeType: logoCache.mimeType,
    };
  }

  try {
    const cfgSnap = await getDoc(doc(db, 'settings', 'config'));
    const rawLogo = cfgSnap.exists() ? (cfgSnap.data().logoUrl as string | undefined) : undefined;
    if (typeof rawLogo === 'string' && rawLogo.startsWith('data:image/')) {
      const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
        rawLogo.trim()
      );
      if (match) {
        const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
        const buf = Buffer.from(match[2], 'base64');
        const version = crypto.createHash('md5').update(buf).digest('hex').slice(0, 10);
        logoCache = { fetchedAt: now, version, buffer: buf, mimeType };
        return { version, buffer: buf, mimeType };
      }
    }
  } catch (err) {
    console.error('Failed to read brand logo for push notification:', err);
  }

  const fallback = readFallbackLogo();
  logoCache = {
    fetchedAt: now,
    version: 'default',
    buffer: fallback,
    mimeType: 'image/png',
  };
  return { version: 'default', buffer: fallback, mimeType: 'image/png' };
}

async function sendPushBatch(
  docs: Array<{ id: string; data: StoredPushSubscription }>,
  payload: {
    title: string;
    body: string;
    icon: string;
    badge: string;
    tag: string;
    url: string;
  }
): Promise<{ sent: number; removed: number }> {
  await ensureVapidConfig();

  const serializedPayload = JSON.stringify(payload);
  let sent = 0;
  let removed = 0;

  await Promise.allSettled(
    docs.map(async (item) => {
      const pushSub: WebPushSubscription = {
        endpoint: item.data.endpoint,
        keys: {
          p256dh: item.data.keys.p256dh,
          auth: item.data.keys.auth,
        },
      };

      try {
        await webpush.sendNotification(pushSub, serializedPayload, {
          TTL: 86400,
          urgency: 'high',
        });
        sent += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          removed += 1;
          await deleteDoc(doc(db, 'pushSubscriptions', item.id)).catch(() => {});
        } else {
          console.error('Web Push delivery error:', err);
        }
      }
    })
  );

  return { sent, removed };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/push/vapid-public-key', async (_req: Request, res: Response) => {
    try {
      const config = await ensureVapidConfig();
      res.json({ publicKey: config.publicKey });
    } catch (err) {
      console.error('Failed to provide VAPID public key:', err);
      res.status(500).json({ error: 'Failed to load push configuration.' });
    }
  });

  app.get('/api/push/logo.png', async (_req: Request, res: Response) => {
    try {
      const logo = await getBrandLogo();
      if (!logo.buffer) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', logo.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(logo.buffer);
    } catch (err) {
      console.error('Failed to serve push logo:', err);
      res.status(500).end();
    }
  });

  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }

      const sub = body.subscription as
        | { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
        | undefined;
      const role = body.role === 'admin' ? 'admin' : body.role === 'member' ? 'member' : null;
      const memberId = sanitizeText(body.memberId, 128);
      const memberName = sanitizeText(body.memberName, 120);

      if (!role) {
        res.status(400).json({ error: 'Valid role is required.' });
        return;
      }
      if (role === 'member' && !memberId) {
        res.status(400).json({ error: 'Member ID is required for member subscriptions.' });
        return;
      }

      const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
      const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
      const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

      if (!isValidPushEndpoint(endpoint) || endpoint.length > 1024 || !p256dh || !auth) {
        res.status(400).json({ error: 'Invalid push subscription payload.' });
        return;
      }
      if (p256dh.length > 512 || auth.length > 512) {
        res.status(400).json({ error: 'Invalid push subscription keys.' });
        return;
      }

      const subId = hashEndpoint(endpoint);
      const record: StoredPushSubscription = {
        endpoint,
        keys: { p256dh, auth },
        role,
        memberId: role === 'member' ? memberId : '',
        memberName: role === 'member' ? memberName : 'Admin',
        updatedAt: Date.now(),
      };

      await setDoc(doc(db, 'pushSubscriptions', subId), record);
      res.json({ ok: true });
    } catch (err) {
      console.error('Failed to save push subscription:', err);
      res.status(500).json({ error: 'Failed to save push subscription.' });
    }
  });

  app.post('/api/push/unsubscribe', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
      if (!endpoint || !isValidPushEndpoint(endpoint)) {
        res.status(400).json({ error: 'Valid endpoint is required.' });
        return;
      }

      const subId = hashEndpoint(endpoint);
      await deleteDoc(doc(db, 'pushSubscriptions', subId));
      res.json({ ok: true });
    } catch (err) {
      console.error('Failed to remove push subscription:', err);
      res.status(500).json({ error: 'Failed to remove push subscription.' });
    }
  });

  app.post('/api/push/notify-admin', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const rawTitle = sanitizeText(body?.title, 120) || 'New Request';
      const messageBody =
        sanitizeText(body?.body, 280) || 'A new request was submitted in Unity Earning.';
      const tag = sanitizeText(body?.tag, 100) || `admin-req-${Date.now()}`;
      const url = sanitizeUrlPath(body?.url);

      const q = query(collection(db, 'pushSubscriptions'), where('role', '==', 'admin'));
      const snap = await getDocs(q);
      const targets = snap.docs
        .map((d) => ({ id: d.id, data: d.data() as StoredPushSubscription }))
        .filter((item) => item.data.endpoint && item.data.keys?.p256dh && item.data.keys?.auth);

      if (targets.length === 0) {
        res.json({ sent: 0, removed: 0 });
        return;
      }

      const logo = await getBrandLogo();
      const result = await sendPushBatch(targets, {
        title: formatUnityPushTitle(rawTitle),
        body: messageBody,
        icon: `/api/push/logo.png?v=${logo.version}`,
        badge: '/pwa-192x192.png',
        tag,
        url,
      });

      res.json(result);
    } catch (err) {
      console.error('Failed to notify admins via Web Push:', err);
      res.status(500).json({ error: 'Failed to send admin notification.' });
    }
  });

  app.post('/api/push/notify-member', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const memberId = sanitizeText(body?.memberId, 128);
      if (!memberId) {
        res.status(400).json({ error: 'Target memberId is required.' });
        return;
      }

      const rawTitle = sanitizeText(body?.title, 120) || 'Request Update';
      const messageBody =
        sanitizeText(body?.body, 280) || 'Your request status was updated in Unity Earning.';
      const tag = sanitizeText(body?.tag, 100) || `member-req-${Date.now()}`;
      const url = sanitizeUrlPath(body?.url);

      const q = query(
        collection(db, 'pushSubscriptions'),
        where('role', '==', 'member'),
        where('memberId', '==', memberId)
      );
      const snap = await getDocs(q);
      const targets = snap.docs
        .map((d) => ({ id: d.id, data: d.data() as StoredPushSubscription }))
        .filter((item) => item.data.endpoint && item.data.keys?.p256dh && item.data.keys?.auth);

      if (targets.length === 0) {
        res.json({ sent: 0, removed: 0 });
        return;
      }

      const logo = await getBrandLogo();
      const result = await sendPushBatch(targets, {
        title: formatUnityPushTitle(rawTitle),
        body: messageBody,
        icon: `/api/push/logo.png?v=${logo.version}`,
        badge: '/pwa-192x192.png',
        tag,
        url,
      });

      res.json(result);
    } catch (err) {
      console.error('Failed to notify member via Web Push:', err);
      res.status(500).json({ error: 'Failed to send member notification.' });
    }
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const sub = body?.subscription as
        | { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
        | undefined;
      const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
      const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
      const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

      if (!isValidPushEndpoint(endpoint) || !p256dh || !auth) {
        res.status(400).json({ error: 'Valid push subscription is required for test push.' });
        return;
      }

      await ensureVapidConfig();
      const logo = await getBrandLogo();
      const payload = JSON.stringify({
        title: 'Unity Earning · Outside Alerts Active',
        body: 'Test notification delivered from server. You will receive updates even when the app is closed.',
        icon: `/api/push/logo.png?v=${logo.version}`,
        badge: '/pwa-192x192.png',
        tag: `unity-test-${Date.now()}`,
        url: '/',
      });

      await webpush.sendNotification(
        {
          endpoint,
          keys: { p256dh, auth },
        },
        payload,
        { TTL: 300, urgency: 'high' }
      );
      res.json({ ok: true });
    } catch (err: unknown) {
      console.error('Test Web Push delivery error:', err);
      const msg =
        err instanceof Error ? err.message : 'Push service rejected test notification.';
      res.status(502).json({ error: msg });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.json({
        id: '/',
        name: 'Unity Earning — Enterprise Request Portal',
        short_name: 'UnityEarning',
        description:
          'Enterprise request, seat allocation, and withdrawal management portal for Unity Earning with real-time synchronization.',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      });
    });

    let cachedDevSw: string | null = null;
    app.get('/sw.js', async (_req: Request, res: Response) => {
      try {
        if (!cachedDevSw) {
          const esbuild = await import('esbuild');
          const result = await esbuild.build({
            entryPoints: [path.resolve(process.cwd(), 'src', 'sw.ts')],
            bundle: true,
            write: false,
            format: 'iife',
            platform: 'browser',
            target: 'es2020',
            define: {
              'self.__WB_MANIFEST': '[]',
              'process.env.NODE_ENV': '"production"',
            },
          });
          cachedDevSw = result.outputFiles[0]?.text || '';
        }
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
        res.send(cachedDevSw);
      } catch (err) {
        console.error('Failed to compile dev /sw.js:', err);
        res.status(500).type('application/javascript').send('// SW build error');
      }
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Unity Earning server listening on http://0.0.0.0:${port}`);
    ensureVapidConfig().catch((err) => {
      console.error('Initial VAPID setup error:', err);
    });
  });
}

void startServer();
