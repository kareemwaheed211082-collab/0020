import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPushNotificationPayload,
  extractPushTopic,
  generatePrivatePushTopic,
  getAlarmToneSpec,
  getStrongVibrationPattern,
  isValidPushTopic,
  normalizeAlarmSettings,
  shouldAutoDismissBanner,
} from './alarmEngine';

test('extractPushTopic strips full ntfy.sh URLs, query strings, slashes, and whitespace', () => {
  assert.equal(extractPushTopic('https://ntfy.sh/kp-abc123456789'), 'kp-abc123456789');
  assert.equal(extractPushTopic('  ntfy.sh/kp-abc123456789/?poll=1  '), 'kp-abc123456789');
  assert.equal(extractPushTopic('/kp-abc123456789/'), 'kp-abc123456789');
});

test('normalizeAlarmSettings clamps repeat interval, volume, toneStyle, and sanitizes topic', () => {
  const normalized = normalizeAlarmSettings({
    persistentAlarm: true,
    repeatIntervalSec: 1,
    volume: 5,
    toneStyle: 'invalid' as 'urgent',
    backgroundPushTopic: 'https://ntfy.sh/kp-test12345678',
  });
  assert.equal(normalized.repeatIntervalSec, 2);
  assert.equal(normalized.volume, 1);
  assert.equal(normalized.toneStyle, 'urgent');
  assert.equal(normalized.backgroundPushTopic, 'kp-test12345678');

  const highInterval = normalizeAlarmSettings({ repeatIntervalSec: 99, volume: 0.05 });
  assert.equal(highInterval.repeatIntervalSec, 10);
  assert.equal(highInterval.volume, 0.3);
});

test('isValidPushTopic and generatePrivatePushTopic enforce safe topic rules', () => {
  const generated = generatePrivatePushTopic();
  assert.ok(generated.startsWith('kp-'));
  assert.equal(isValidPushTopic(generated), true);
  assert.equal(isValidPushTopic('https://ntfy.sh/' + generated), true);
  assert.equal(isValidPushTopic('short'), false);
  assert.equal(isValidPushTopic('arabic-قناة'), false);
});

test('getStrongVibrationPattern produces stronger sustained bursts when enabled', () => {
  const strong = getStrongVibrationPattern(true, 'expense');
  const normal = getStrongVibrationPattern(false, 'expense');
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
  assert.ok(sum(strong) > sum(normal) * 3);
  assert.ok(strong.length >= 5);
});

test('shouldAutoDismissBanner keeps banner pinned during persistent alarms', () => {
  assert.equal(shouldAutoDismissBanner(true), false);
  assert.equal(shouldAutoDismissBanner(false), true);
});

test('getAlarmToneSpec returns distinct loud oscillator patterns for each style', () => {
  const urgent = getAlarmToneSpec('urgent', 'income');
  const siren = getAlarmToneSpec('siren', 'expense');
  const bell = getAlarmToneSpec('bell', 'attendance');
  assert.ok(urgent.length >= 4);
  assert.ok(siren.every((s) => s.waveform === 'sawtooth'));
  assert.ok(bell.every((s) => s.waveform === 'triangle'));
});

test('buildPushNotificationPayload validates enable flag, topic, and truncates safely', () => {
  const disabled = buildPushNotificationPayload(
    normalizeAlarmSettings({ backgroundPushEnabled: false, backgroundPushTopic: 'kp-validtopic123' }),
    'عنوان',
    'رسالة',
    'income'
  );
  assert.equal(disabled, null);

  const invalidTopic = buildPushNotificationPayload(
    normalizeAlarmSettings({ backgroundPushEnabled: true, backgroundPushTopic: 'bad' }),
    'عنوان',
    'رسالة',
    'income'
  );
  assert.equal(invalidTopic, null);

  const valid = buildPushNotificationPayload(
    normalizeAlarmSettings({ backgroundPushEnabled: true, backgroundPushTopic: 'kp-validtopic123' }),
    'تنبيه حضور متأخر',
    'تم تسجيل حضور موظف متأخر ساعتين',
    'attendance'
  );
  assert.deepEqual(valid, {
    topic: 'kp-validtopic123',
    title: 'تنبيه حضور متأخر',
    message: 'تم تسجيل حضور موظف متأخر ساعتين',
    alertType: 'attendance',
  });
});
