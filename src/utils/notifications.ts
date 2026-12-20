import type { AlertType } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/**
 * Plays a loud, clear multi-tone alert chime using the Web Audio API.
 */
export function playAlertTone(alertType: AlertType): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const patterns: Record<AlertType, number[]> = {
      income: [587.33, 783.99, 1046.5],      // D5-G5-C6 bright chime
      expense: [440, 349.23, 329.63],        // A4-F4-E4 caution descending
      advance: [523.25, 392, 523.25, 659.25], // distinct double alert
      attendance: [698.46, 880, 698.46],     // bell alert
    };
    const notes = patterns[alertType] || [660, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.32, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.2);
    });
  } catch {
    // Audio playback may be blocked until first user gesture
  }
}

export function triggerVibration(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([180, 80, 180]);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

interface ExtendedNotificationOptions extends NotificationOptions {
  vibrate?: number[];
  renotify?: boolean;
  actions?: Array<{ action: string; title: string }>;
}

export async function sendBrowserNotification(
  title: string,
  body: string,
  meta?: { alertId?: string; alertType?: AlertType; strongVibration?: boolean }
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const alertId = meta?.alertId || '';
  const vibratePattern =
    meta?.strongVibration === false
      ? [220, 100, 220]
      : [700, 180, 700, 180, 900, 180, 700];

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: alertId ? `kp-${alertId}` : `kareem-print-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: vibratePattern,
    data: {
      alertId,
      alertType: meta?.alertType || 'income',
      url: '/',
    },
    actions: [
      { action: 'mark_seen', title: '✓ إيقاف والتأكيد' },
      { action: 'open_app', title: 'فتح التطبيق' },
    ],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    const fallback = new Notification(title, {
      body: options.body,
      icon: options.icon,
      badge: options.badge,
      dir: options.dir,
      lang: options.lang,
      tag: options.tag,
      requireInteraction: true,
      data: options.data,
    });
    fallback.onclick = () => {
      window.focus();
      fallback.close();
    };
    return true;
  } catch {
    return false;
  }
}

const SEEN_CACHE_NAME = 'kp-seen-alerts-v1';
const SEEN_CACHE_KEY = '/__kp_seen_alerts';

/**
 * Reads any alert IDs that were marked "seen" directly from a phone/OS notification
 * while the app tab was closed or backgrounded, then clears the queue.
 */
export async function consumeQueuedSeenAlertIds(): Promise<string[]> {
  if (typeof window === 'undefined' || !('caches' in window)) return [];
  try {
    const cache = await caches.open(SEEN_CACHE_NAME);
    const res = await cache.match(SEEN_CACHE_KEY);
    if (!res) return [];
    const data = await res.json();
    await cache.delete(SEEN_CACHE_KEY);
    return Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
  } catch {
    return [];
  }
}
