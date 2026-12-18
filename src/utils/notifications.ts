export type NotificationPermStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export interface LiveAlertBannerItem {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'danger';
  createdAt: number;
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

  const notifIcon = icon && icon.startsWith('data:') ? icon : '/pwa-192x192.png';

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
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
    new Notification(title, {
      body,
      icon: notifIcon,
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
