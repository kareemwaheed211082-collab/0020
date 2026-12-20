import type { AlertType } from '../types';

export type AlarmToneStyle = 'urgent' | 'siren' | 'bell';

export interface AlarmSettings {
  persistentAlarm: boolean;
  repeatIntervalSec: number;
  volume: number;
  toneStyle: AlarmToneStyle;
  strongVibration: boolean;
  keepScreenAwake: boolean;
  backgroundPushEnabled: boolean;
  backgroundPushTopic: string;
}

export interface AlarmNoteStep {
  freqStart: number;
  freqEnd: number;
  offsetSec: number;
  durationSec: number;
  waveform: OscillatorType;
}

export interface BackgroundPushRequest {
  topic: string;
  title: string;
  message: string;
  alertType: AlertType;
}

export const ALARM_SETTINGS_STORAGE_KEY = 'kareem_print_alarm_settings_v1';

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  persistentAlarm: true,
  repeatIntervalSec: 3,
  volume: 1,
  toneStyle: 'urgent',
  strongVibration: true,
  keepScreenAwake: false,
  backgroundPushEnabled: false,
  backgroundPushTopic: '',
};

const VALID_TONE_STYLES: ReadonlySet<string> = new Set(['urgent', 'siren', 'bell']);
const PUSH_TOPIC_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

/**
 * Extracts a clean ntfy topic name whether the user pasted a plain topic
 * or a full URL like https://ntfy.sh/kp-xxxxxxxxxxxxxx.
 */
export function extractPushTopic(raw: string): string {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  value = value.replace(/^https?:\/\/(?:www\.)?ntfy\.sh\/?/i, '');
  value = value.replace(/^ntfy\.sh\/?/i, '');
  value = value.split(/[?#]/)[0].trim();
  value = value.replace(/^\/+|\/+$/g, '');
  return value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

/**
 * Validates a private push channel topic identifier.
 */
export function isValidPushTopic(topic: string): boolean {
  return PUSH_TOPIC_REGEX.test(extractPushTopic(topic));
}

/**
 * Generates a hard-to-guess private push channel topic name for the owner's devices.
 */
export function generatePrivatePushTopic(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(14);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `kp-${suffix}`;
}

/**
 * Normalizes persisted alarm settings into safe, bounded values.
 */
export function normalizeAlarmSettings(input?: Partial<AlarmSettings> | null): AlarmSettings {
  const raw = input || {};
  const intervalRaw = Number(raw.repeatIntervalSec);
  const repeatIntervalSec = Number.isFinite(intervalRaw)
    ? Math.min(10, Math.max(2, Math.round(intervalRaw)))
    : DEFAULT_ALARM_SETTINGS.repeatIntervalSec;

  const volRaw = Number(raw.volume);
  const volume = Number.isFinite(volRaw)
    ? Math.min(1, Math.max(0.3, Number(volRaw.toFixed(2))))
    : DEFAULT_ALARM_SETTINGS.volume;

  const toneStyle: AlarmToneStyle =
    typeof raw.toneStyle === 'string' && VALID_TONE_STYLES.has(raw.toneStyle)
      ? (raw.toneStyle as AlarmToneStyle)
      : DEFAULT_ALARM_SETTINGS.toneStyle;

  const cleanTopic =
    typeof raw.backgroundPushTopic === 'string'
      ? extractPushTopic(raw.backgroundPushTopic)
      : '';

  return {
    persistentAlarm:
      typeof raw.persistentAlarm === 'boolean'
        ? raw.persistentAlarm
        : DEFAULT_ALARM_SETTINGS.persistentAlarm,
    repeatIntervalSec,
    volume,
    toneStyle,
    strongVibration:
      typeof raw.strongVibration === 'boolean'
        ? raw.strongVibration
        : DEFAULT_ALARM_SETTINGS.strongVibration,
    keepScreenAwake: Boolean(raw.keepScreenAwake),
    backgroundPushEnabled: Boolean(raw.backgroundPushEnabled),
    backgroundPushTopic: cleanTopic,
  };
}

/**
 * Loads device-local alarm settings safely.
 */
export function loadAlarmSettings(): AlarmSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_ALARM_SETTINGS };
  try {
    const raw = window.localStorage.getItem(ALARM_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ALARM_SETTINGS };
    return normalizeAlarmSettings(JSON.parse(raw) as Partial<AlarmSettings>);
  } catch {
    return { ...DEFAULT_ALARM_SETTINGS };
  }
}

/**
 * Saves device-local alarm settings safely.
 */
export function saveAlarmSettings(settings: AlarmSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ALARM_SETTINGS_STORAGE_KEY, JSON.stringify(normalizeAlarmSettings(settings)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Returns the vibration pattern (ms on/off) for phone alerts.
 */
export function getStrongVibrationPattern(strong: boolean, alertType: AlertType): number[] {
  if (!strong) return [200, 100, 200];
  switch (alertType) {
    case 'expense':
      return [700, 160, 700, 160, 900];
    case 'advance':
      return [500, 120, 500, 120, 500, 120, 800];
    case 'attendance':
      return [600, 150, 600, 150, 800];
    case 'income':
    default:
      return [650, 150, 650, 150, 850];
  }
}

/**
 * Determines whether the in-app banner should auto-dismiss.
 * Persistent alarms stay pinned until manually stopped/acknowledged.
 */
export function shouldAutoDismissBanner(persistentAlarm: boolean): boolean {
  return !persistentAlarm;
}

/**
 * Builds the loud multi-step oscillator pattern for a single alarm cycle.
 */
export function getAlarmToneSpec(toneStyle: AlarmToneStyle, alertType: AlertType): AlarmNoteStep[] {
  if (toneStyle === 'siren') {
    return [
      { freqStart: 780, freqEnd: 1380, offsetSec: 0, durationSec: 0.42, waveform: 'sawtooth' },
      { freqStart: 1380, freqEnd: 780, offsetSec: 0.44, durationSec: 0.42, waveform: 'sawtooth' },
      { freqStart: 780, freqEnd: 1450, offsetSec: 0.88, durationSec: 0.44, waveform: 'sawtooth' },
    ];
  }
  if (toneStyle === 'bell') {
    const base = alertType === 'expense' ? 660 : alertType === 'advance' ? 784 : 880;
    return [
      { freqStart: base, freqEnd: base, offsetSec: 0, durationSec: 0.16, waveform: 'triangle' },
      { freqStart: base * 1.25, freqEnd: base * 1.25, offsetSec: 0.19, durationSec: 0.16, waveform: 'triangle' },
      { freqStart: base, freqEnd: base, offsetSec: 0.42, durationSec: 0.16, waveform: 'triangle' },
      { freqStart: base * 1.25, freqEnd: base * 1.25, offsetSec: 0.61, durationSec: 0.22, waveform: 'triangle' },
    ];
  }
  // 'urgent' default: loud, unmistakable triple pulse
  const high = alertType === 'expense' ? 987.77 : 1174.66;
  const low = alertType === 'expense' ? 739.99 : 880;
  return [
    { freqStart: low, freqEnd: high, offsetSec: 0, durationSec: 0.18, waveform: 'square' },
    { freqStart: high, freqEnd: high, offsetSec: 0.22, durationSec: 0.18, waveform: 'square' },
    { freqStart: low, freqEnd: high * 1.08, offsetSec: 0.46, durationSec: 0.22, waveform: 'square' },
    { freqStart: high * 1.08, freqEnd: low, offsetSec: 0.72, durationSec: 0.24, waveform: 'square' },
  ];
}

/**
 * Builds the validated JSON payload sent to our backend push proxy route.
 */
export function buildPushNotificationPayload(
  settings: AlarmSettings,
  title: string,
  message: string,
  alertType: AlertType
): BackgroundPushRequest | null {
  if (!settings.backgroundPushEnabled) return null;
  const topic = settings.backgroundPushTopic.trim();
  if (!isValidPushTopic(topic)) return null;
  const cleanTitle = title.trim().slice(0, 150);
  const cleanMessage = message.trim().slice(0, 400);
  if (!cleanTitle || !cleanMessage) return null;
  return {
    topic,
    title: cleanTitle,
    message: cleanMessage,
    alertType,
  };
}

// ---------------------------------------------------------------------------
// Live Audio, Vibration, Repeating Alarm Loop, and Screen Wake Lock Controller
// ---------------------------------------------------------------------------

let sharedAudioCtx: AudioContext | null = null;
let alarmLoopTimer: ReturnType<typeof setInterval> | null = null;
let activeAlertType: AlertType = 'income';
let activeSettingsSnapshot: AlarmSettings = { ...DEFAULT_ALARM_SETTINGS };
let activeRingingIds = new Set<string>();
let alarmListeners = new Set<(ids: string[]) => void>();
let currentWakeLock: WakeLockSentinel | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks AudioContext on user gesture so alarms can ring reliably on phones.
 */
export function unlockAlarmAudio(): void {
  try {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore audio unlock errors
  }
}

export function triggerAlarmVibration(strong: boolean, alertType: AlertType): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(getStrongVibrationPattern(strong, alertType));
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export function stopAlarmVibration(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export function playSingleAlarmPulse(
  alertType: AlertType,
  toneStyle: AlarmToneStyle,
  volume: number,
  strongVibration: boolean,
  playSound: boolean
): void {
  if (strongVibration) {
    triggerAlarmVibration(true, alertType);
  }
  if (!playSound) return;

  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const steps = getAlarmToneSpec(toneStyle, alertType);
    const safeVol = Math.min(1, Math.max(0.15, volume));
    // Route through a gentle compressor so loud alarm tones stay clear without harsh clipping
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(safeVol * 0.65, now);

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, now);
      compressor.knee.setValueAtTime(12, now);
      compressor.ratio.setValueAtTime(8, now);
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);
    } else {
      masterGain.connect(ctx.destination);
    }

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = step.waveform;
      const startAt = now + step.offsetSec;
      const endAt = startAt + step.durationSec;
      osc.frequency.setValueAtTime(step.freqStart, startAt);
      if (step.freqEnd !== step.freqStart) {
        osc.frequency.linearRampToValueAtTime(step.freqEnd, endAt);
      }

      env.gain.setValueAtTime(0.001, startAt);
      env.gain.exponentialRampToValueAtTime(0.85, startAt + 0.02);
      env.gain.setValueAtTime(0.8, Math.max(startAt + 0.03, endAt - 0.04));
      env.gain.exponentialRampToValueAtTime(0.001, endAt);

      osc.connect(env);
      env.connect(masterGain);

      osc.start(startAt);
      osc.stop(endAt + 0.02);
    }
  } catch {
    // Browser may block audio until first user gesture
  }
}

function notifyAlarmListeners(): void {
  const snapshot = Array.from(activeRingingIds);
  alarmListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeRingingAlarms(cb: (ids: string[]) => void): () => void {
  alarmListeners.add(cb);
  cb(Array.from(activeRingingIds));
  return () => {
    alarmListeners.delete(cb);
  };
}

export function startRepeatingAlarm(
  alertId: string,
  alertType: AlertType,
  settings: AlarmSettings,
  playSound: boolean
): void {
  const normalized = normalizeAlarmSettings(settings);
  activeAlertType = alertType;
  activeSettingsSnapshot = normalized;
  if (alertId) {
    activeRingingIds.add(alertId);
  } else {
    activeRingingIds.add(`alarm-${Date.now()}`);
  }
  notifyAlarmListeners();

  // Fire immediately on arrival
  playSingleAlarmPulse(
    activeAlertType,
    normalized.toneStyle,
    normalized.volume,
    normalized.strongVibration,
    playSound
  );

  // Restart interval with the latest repeat speed & settings
  if (alarmLoopTimer) {
    clearInterval(alarmLoopTimer);
    alarmLoopTimer = null;
  }

  if (normalized.persistentAlarm) {
    const intervalMs = normalized.repeatIntervalSec * 1000;
    alarmLoopTimer = setInterval(() => {
      if (activeRingingIds.size === 0) {
        if (alarmLoopTimer) {
          clearInterval(alarmLoopTimer);
          alarmLoopTimer = null;
        }
        return;
      }
      playSingleAlarmPulse(
        activeAlertType,
        activeSettingsSnapshot.toneStyle,
        activeSettingsSnapshot.volume,
        activeSettingsSnapshot.strongVibration,
        playSound
      );
    }, intervalMs);
  }
}

export function stopRepeatingAlarm(alertId?: string): void {
  if (alertId) {
    activeRingingIds.delete(alertId);
  } else {
    activeRingingIds.clear();
  }

  if (activeRingingIds.size === 0) {
    if (alarmLoopTimer) {
      clearInterval(alarmLoopTimer);
      alarmLoopTimer = null;
    }
    stopAlarmVibration();
  }
  notifyAlarmListeners();
}

export async function requestWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> };
    };
    if (!nav.wakeLock) return false;
    if (currentWakeLock && !currentWakeLock.released) return true;
    currentWakeLock = await nav.wakeLock.request('screen');
    currentWakeLock.addEventListener('release', () => {
      currentWakeLock = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  if (!currentWakeLock) return;
  try {
    await currentWakeLock.release();
  } catch {
    // Already released
  } finally {
    currentWakeLock = null;
  }
}

export interface PushDeliveryResult {
  ok: boolean;
  id?: string | null;
  topic?: string;
  time?: number;
  channelUrl?: string;
  error?: string;
}

export interface PushChannelVerifyResult {
  ok: boolean;
  topic?: string;
  channelUrl?: string;
  messageCount?: number;
  latestTime?: number | null;
  latestTitle?: string | null;
  error?: string;
}

/**
 * Dispatches an instant background push notification via our server-side proxy
 * so phones receive alerts even when the browser/PWA is completely closed.
 */
export async function sendBackgroundPushNotification(
  settings: AlarmSettings,
  title: string,
  message: string,
  alertType: AlertType
): Promise<PushDeliveryResult> {
  const payload = buildPushNotificationPayload(settings, title, message, alertType);
  if (!payload) {
    return {
      ok: false,
      error: 'تأكد من تفعيل الإشعارات الخلفية وكتابة رمز قناة خاص (8 أحرف إنجليزية أو أكثر).',
    };
  }
  try {
    const res = await fetch('/api/push/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as PushDeliveryResult;
    if (!res.ok) {
      return { ok: false, error: body.error || `تعذر إرسال الإشعار (${res.status})` };
    }
    return {
      ok: true,
      id: body.id ?? null,
      topic: body.topic || payload.topic,
      time: body.time,
      channelUrl: body.channelUrl || `https://ntfy.sh/${payload.topic}`,
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم الإشعارات الفورية حالياً.' };
  }
}

/**
 * Queries our server proxy to confirm messages actually reached ntfy.sh on this topic.
 */
export async function verifyBackgroundPushChannel(
  rawTopic: string
): Promise<PushChannelVerifyResult> {
  const topic = extractPushTopic(rawTopic);
  if (!isValidPushTopic(topic)) {
    return { ok: false, error: 'رمز القناة غير صالح (8 إلى 64 حرفاً أو رقماً إنجليزياً).' };
  }
  try {
    const res = await fetch(`/api/push/verify?topic=${encodeURIComponent(topic)}`);
    const body = (await res.json().catch(() => ({}))) as PushChannelVerifyResult;
    if (!res.ok) {
      return { ok: false, error: body.error || `تعذر فحص القناة (${res.status})` };
    }
    return {
      ok: true,
      topic: body.topic || topic,
      channelUrl: body.channelUrl || `https://ntfy.sh/${topic}`,
      messageCount: typeof body.messageCount === 'number' ? body.messageCount : 0,
      latestTime: body.latestTime ?? null,
      latestTitle: body.latestTitle ?? null,
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم فحص الإشعارات حالياً.' };
  }
}
