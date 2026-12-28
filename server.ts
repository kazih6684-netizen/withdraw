import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import path from 'path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 10;
const MAX_RATE_ENTRIES = 5000;

// Ephemeral signing key fallback if SESSION_SECRET is not set
const signingSecret =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface RateEntry {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, RateEntry>();

function pruneRateMap() {
  const now = Date.now();
  for (const [key, entry] of loginAttempts.entries()) {
    if (entry.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
  if (loginAttempts.size > MAX_RATE_ENTRIES) {
    const excess = loginAttempts.size - MAX_RATE_ENTRIES;
    let removed = 0;
    for (const key of loginAttempts.keys()) {
      loginAttempts.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function getClientKey(req: Request): string {
  // Rely on Express req.ip computed under `trust proxy: 1` instead of spoofable leftmost X-Forwarded-For
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey: string): boolean {
  pruneRateMap();
  const entry = loginAttempts.get(clientKey);
  if (!entry) return false;
  return entry.count >= RATE_MAX_ATTEMPTS && entry.resetAt > Date.now();
}

function recordFailedAttempt(clientKey: string) {
  pruneRateMap();
  const now = Date.now();
  const existing = loginAttempts.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function clearAttempts(clientKey: string) {
  loginAttempts.delete(clientKey);
}

function getConfiguredEnvPasscode(): string | null {
  const raw = process.env.ADMIN_PASSCODE?.trim();
  if (!raw || raw.length === 0) return null;
  return raw;
}

function safeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', signingSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadB64)
    .digest('base64url');

  const actualBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return payload.role === 'admin' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use('/api/auth', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const envPasscode = getConfiguredEnvPasscode();
    res.json({
      configured: Boolean(envPasscode),
      source: envPasscode ? 'env' : 'unconfigured',
    });
  });

  app.post('/api/auth/admin-login', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ ok: false, error: 'Too many failed attempts. Please try again later.' });
      return;
    }

    const envPasscode = getConfiguredEnvPasscode();
    if (!envPasscode) {
      res.status(503).json({
        ok: false,
        needsSecret: true,
        error: 'Admin PIN not set yet. Add ADMIN_PASSCODE in Settings → Secrets.',
      });
      return;
    }

    const rawPasscode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!rawPasscode || rawPasscode.length > 32) {
      recordFailedAttempt(clientKey);
      res.status(400).json({ ok: false, error: 'Please enter a valid passcode.' });
      return;
    }

    if (!safeEqualStrings(rawPasscode, envPasscode)) {
      recordFailedAttempt(clientKey);
      res.status(401).json({ ok: false, error: 'Incorrect passcode. Please try again.' });
      return;
    }

    clearAttempts(clientKey);
    const token = signAdminToken();
    res.json({ ok: true, token });
  });

  app.get('/api/auth/admin-verify', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token || !verifyAdminToken(token)) {
      res.status(401).json({ ok: false, valid: false });
      return;
    }
    res.json({ ok: true, valid: true });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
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
  });
}

void startServer();
