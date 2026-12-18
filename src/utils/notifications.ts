export type NotificationPermStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export interface LiveAlertBannerItem {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'danger';
  createdAt: number;
}

export interface PushTargetIdentity {
  role: 'admin' | 'member';
  memberId?: string;
  memberName?: string;
}

const BG_PERMISSION_KEY = 'unity_bg_permission_enabled';
const PERMISSION_PROMPT_SEEN_KEY = 'unity_permission_prompt_dismissed';

export function getNotificationPermission(): NotificationPermStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermission();
  }
}

export function getBackgroundPermissionEnabled(): boolean {
  try {
    return localStorage.getItem(BG_PERMISSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export async function enableBackgroundAccess(): Promise<{
  persistedStorage: boolean;
  serviceWorkerReady: boolean;
}> {
  let persistedStorage = false;
  let serviceWorkerReady = false;

  try {
    localStorage.setItem(BG_PERMISSION_KEY, 'true');
  } catch {
    // ignore
  }

  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      persistedStorage = await navigator.storage.persist();
    } catch {
      persistedStorage = false;
    }
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      serviceWorkerReady = Boolean(reg);
    } catch {
      serviceWorkerReady = false;
    }
  }

  return { persistedStorage, serviceWorkerReady };
}

export function hasDismissedPermissionPrompt(): boolean {
  try {
    return sessionStorage.getItem(PERMISSION_PROMPT_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markPermissionPromptDismissed(): void {
  try {
    sessionStorage.setItem(PERMISSION_PROMPT_SEEN_KEY, 'true');
  } catch {
    // ignore
  }
}

export function clearPermissionPromptDismissed(): void {
  try {
    sessionStorage.removeItem(PERMISSION_PROMPT_SEEN_KEY);
  } catch {
    // ignore
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function subscribeDeviceToWebPush(target: PushTargetIdentity): Promise<boolean> {
  if (!isWebPushSupported()) return false;
  if (getNotificationPermission() !== 'granted') return false;
  if (target.role === 'member' && !target.memberId) return false;

  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return false;

    const keyRes = await fetch('/api/push/vapid-public-key');
    if (!keyRes.ok) return false;
    const keyJson = (await keyRes.json()) as { publicKey?: string };
    const publicKey = keyJson.publicKey;
    if (!publicKey) return false;

    const appServerKey = urlBase64ToUint8Array(publicKey);
    let subscription = await reg.pushManager.getSubscription();

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    } else {
      const existingKey = subscription.options?.applicationServerKey;
      if (existingKey) {
        const existingBytes = new Uint8Array(existingKey);
        const matches =
          existingBytes.length === appServerKey.length &&
          existingBytes.every((b, idx) => b === appServerKey[idx]);
        if (!matches) {
          await subscription.unsubscribe().catch(() => {});
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey,
          });
        }
      }
    }

    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        role: target.role,
        memberId: target.memberId || '',
        memberName: target.memberName || '',
      }),
    });

    return saveRes.ok;
  } catch {
    return false;
  }
}

export async function unsubscribeDeviceFromWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export async function sendPushToAdmin(params: {
  title: string;
  body: string;
  tag: string;
  url?: string;
}): Promise<void> {
  try {
    await fetch('/api/push/notify-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // ignore network/background dispatch error
  }
}

export async function sendPushToMember(params: {
  memberId: string;
  title: string;
  body: string;
  tag: string;
  url?: string;
}): Promise<void> {
  if (!params.memberId) return;
  try {
    await fetch('/api/push/notify-member', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // ignore network/background dispatch error
  }
}

export function playNotificationTone(tone: 'info' | 'success' | 'danger' = 'info'): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    if (tone === 'success') {
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
    } else if (tone === 'danger') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(349.23, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(783.99, now + 0.09);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);

    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay-blocked audio
  }
}

function formatUnityNotificationTitle(rawTitle: string): string {
  const clean = rawTitle.trim();
  if (!clean) return 'Unity Earning · Notification';
  if (clean.toLowerCase().includes('unity earning')) return clean;
  return `Unity Earning · ${clean}`;
}

export async function dispatchSystemNotification({
  title,
  body,
  tag,
  icon,
  tone = 'info',
}: {
  title: string;
  body: string;
  tag: string;
  icon?: string;
  tone?: 'info' | 'success' | 'danger';
}): Promise<boolean> {
  playNotificationTone(tone);

  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch {
      // ignore
    }
  }

  if (getNotificationPermission() !== 'granted') {
    return false;
  }

  const brandedTitle = formatUnityNotificationTitle(title);
  const notifIcon = icon && icon.startsWith('data:') ? icon : '/api/push/logo.png';

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(brandedTitle, {
          body,
          icon: notifIcon,
          badge: '/pwa-192x192.png',
          tag,
          requireInteraction: false,
          data: { url: '/' },
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(brandedTitle, {
      body,
      icon: notifIcon,
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
