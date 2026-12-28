// Client-side salted SHA-256 hashing & safe API JSON helper for Admin PIN verification.
// Keeps plaintext Admin PINs out of Firestore settings/config while working across
// both Express dev servers and static/shared phone deployments.

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generatePinSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export async function hashAdminPin(pin: string, salt: string): Promise<string> {
  const normalized = `${salt}:${pin.trim()}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }

  throw new Error('Secure Web Crypto API is unavailable on this browser.');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyAdminPinHash(
  candidatePin: string,
  salt?: string,
  expectedHash?: string
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  try {
    const computed = await hashAdminPin(candidatePin, salt);
    return constantTimeHexEqual(computed.toLowerCase(), expectedHash.toLowerCase());
  } catch {
    return false;
  }
}

export interface SafeJsonResult<T> {
  reachable: boolean;
  ok: boolean;
  status: number;
  data: T | null;
}

export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  try {
    const res = await fetch(input, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      // Static/proxy hosts return HTML 404 pages like "The page could not be found"
      return { reachable: false, ok: false, status: res.status, data: null };
    }
    const text = await res.text();
    if (!text) {
      return { reachable: false, ok: res.ok, status: res.status, data: null };
    }
    const parsed = JSON.parse(text) as T;
    return { reachable: true, ok: res.ok, status: res.status, data: parsed };
  } catch {
    return { reachable: false, ok: false, status: 0, data: null };
  }
}
