import React, { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  RefreshCw,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  extractPushTopic,
  generatePrivatePushTopic,
  isValidPushTopic,
  type AlarmToneStyle,
} from '../utils/alarmEngine';

export const PushNotificationSetupPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    alarmSettings,
    updateAlarmSettings,
    sendTestBackgroundPush,
    verifyPushChannel,
    lastPushStatus,
    wakeLockActive,
  } = useApp();

  const [pushTestBusy, setPushTestBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [pushTestStatus, setPushTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [topicCopied, setTopicCopied] = useState(false);
  const [urlCopied, setUrlCopied] = useState(false);

  const cleanTopic = extractPushTopic(alarmSettings.backgroundPushTopic);
  const topicValid = isValidPushTopic(cleanTopic);
  const hasUppercase = /[A-Z]/.test(cleanTopic);
  const channelUrl = topicValid ? `https://ntfy.sh/${cleanTopic}` : '';

  const handleGenerateTopic = () => {
    const newTopic = generatePrivatePushTopic();
    // Auto-enable push so real events immediately dispatch once subscribed on the phone
    updateAlarmSettings({
      backgroundPushTopic: newTopic,
      backgroundPushEnabled: true,
    });
    setPushTestStatus(null);
    setVerifyStatus(null);
  };

  const handleCopyText = async (value: string, setFlag: (v: boolean) => void) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFlag(true);
      window.setTimeout(() => setFlag(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTestBackgroundPush = async () => {
    setPushTestBusy(true);
    setPushTestStatus(null);
    try {
      if (!alarmSettings.backgroundPushEnabled && topicValid) {
        updateAlarmSettings({ backgroundPushEnabled: true });
      }
      const res = await sendTestBackgroundPush();
      if (res.ok) {
        const idNote = res.id ? ` (مرجع: ${res.id})` : '';
        setPushTestStatus({
          ok: true,
          text: `تم التوصيل لخادم ntfy بنجاح${idNote}. إذا لم يرن الهاتف خلال 5 ثوانٍ، اضغط «فحص الاتصال بالقناة» وراجع الخطوات بالأسفل.`,
        });
      } else {
        setPushTestStatus({
          ok: false,
          text: res.error || 'تعذر إرسال الإشعار الخلفي.',
        });
      }
    } finally {
      setPushTestBusy(false);
    }
  };

  const handleVerifyChannel = async () => {
    setVerifyBusy(true);
    setVerifyStatus(null);
    try {
      const res = await verifyPushChannel(cleanTopic);
      if (!res.ok) {
        setVerifyStatus({
          ok: false,
          text: res.error || 'تعذر فحص القناة.',
        });
      } else if ((res.messageCount || 0) === 0) {
        setVerifyStatus({
          ok: false,
          text: `القناة «${res.topic}» متصلة ولكن لا توجد بها رسائل خلال آخر 12 ساعة. اضغط «إرسال اختبار فوري» أولاً وتأكد من مطابقة نفس الاسم تماماً في تطبيق ntfy.`,
        });
      } else {
        const timeText = res.latestTime
          ? new Date(res.latestTime * 1000).toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            })
          : '';
        setVerifyStatus({
          ok: true,
          text: `ممتاز! الخادم يستقبل بنجاح — يوجد ${res.messageCount} إشعار على القناة «${res.topic}»${timeText ? ` (آخرها الساعة ${timeText})` : ''}. إذا لم يظهر على هاتفك، فالمشكلة من إعدادات تطبيق ntfy على الهاتف (توفير البطارية أو اسم القناة أو الخادم الافتراضي).`,
        });
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const lastTimeText = lastPushStatus?.time
    ? new Date(lastPushStatus.time * 1000).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : '';

  return (
    <div
      className={`space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 text-[11px] dark:border-indigo-800/60 dark:bg-indigo-950/25 ${
        compact ? 'max-h-[46vh] overflow-y-auto' : ''
      }`}
    >
      {/* Sound & Vibration Settings */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
          <Volume2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>الرنين والاهتزاز المتكرر داخل التطبيق</span>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-2 font-bold">
          <span>لا يفصل حتى تضغط إيقاف (شوفتها)</span>
          <input
            type="checkbox"
            checked={alarmSettings.persistentAlarm}
            onChange={(e) => updateAlarmSettings({ persistentAlarm: e.target.checked })}
            className="h-4 w-4 accent-[#637EE7]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-2 font-bold">
          <span>اهتزاز عالي وقوي للهاتف</span>
          <input
            type="checkbox"
            checked={alarmSettings.strongVibration}
            onChange={(e) => updateAlarmSettings({ strongVibration: e.target.checked })}
            className="h-4 w-4 accent-[#637EE7]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-2 font-bold">
          <span>إبقاء شاشة الموبايل مضاءة {wakeLockActive ? '• نشط' : ''}</span>
          <input
            type="checkbox"
            checked={alarmSettings.keepScreenAwake}
            onChange={(e) => updateAlarmSettings({ keepScreenAwake: e.target.checked })}
            className="h-4 w-4 accent-[#637EE7]"
          />
        </label>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              ['urgent', 'عاجل عالي'],
              ['siren', 'صفارة'],
              ['bell', 'جرس قوي'],
            ] as Array<[AlarmToneStyle, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => updateAlarmSettings({ toneStyle: key })}
              className={`rounded-lg py-1 text-[10px] font-bold transition ${
                alarmSettings.toneStyle === key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-[10px] font-bold">
              <span>علو الصوت</span>
              <span className="kp-tabular">{Math.round(alarmSettings.volume * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label="علو صوت التنبيه"
              min="0.3"
              max="1"
              step="0.05"
              value={alarmSettings.volume}
              onChange={(e) => updateAlarmSettings({ volume: Number(e.target.value) })}
              className="w-full accent-[#637EE7]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] font-bold">
              <span>التكرار كل</span>
              <span className="kp-tabular">{alarmSettings.repeatIntervalSec} ث</span>
            </div>
            <input
              type="range"
              aria-label="تكرار التنبيه بالثواني"
              min="2"
              max="10"
              step="1"
              value={alarmSettings.repeatIntervalSec}
              onChange={(e) =>
                updateAlarmSettings({ repeatIntervalSec: Number(e.target.value) })
              }
              className="w-full accent-[#637EE7]"
            />
          </div>
        </div>
      </div>

      {/* Closed-App Phone Push (ntfy.sh) */}
      <div className="space-y-2 border-t border-indigo-200/70 pt-2.5 dark:border-indigo-800/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            <Smartphone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>استلام الإشعار والتطبيق مغلق (ntfy)</span>
          </div>
          <span
            className={`text-[10px] font-bold ${
              alarmSettings.backgroundPushEnabled && topicValid
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {alarmSettings.backgroundPushEnabled && topicValid ? 'مفعّل وجاهز' : 'يحتاج ربط'}
          </span>
        </div>

        <label className="flex cursor-pointer flex-nowrap items-center justify-between gap-2 font-bold">
          <span className="min-w-0">تفعيل الإرسال الفوري للهاتف</span>
          <input
            type="checkbox"
            checked={alarmSettings.backgroundPushEnabled}
            onChange={(e) => {
              const checked = e.target.checked;
              if (checked && !topicValid) {
                updateAlarmSettings({
                  backgroundPushEnabled: true,
                  backgroundPushTopic: generatePrivatePushTopic(),
                });
              } else {
                updateAlarmSettings({ backgroundPushEnabled: checked });
              }
            }}
            className="h-4 w-4 shrink-0 accent-emerald-600"
          />
        </label>

        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <input
              type="text"
              dir="ltr"
              value={alarmSettings.backgroundPushTopic}
              onChange={(e) =>
                updateAlarmSettings({ backgroundPushTopic: extractPushTopic(e.target.value) })
              }
              placeholder="kp-xxxxxxxxxxxxxx أو الصق رابط ntfy"
              aria-label="رمز قناة إشعارات الهاتف"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleGenerateTopic}
              title="توليد رمز خاص وتفعيله"
              aria-label="توليد رمز خاص"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleCopyText(cleanTopic, setTopicCopied)}
              title="نسخ الرمز"
              aria-label="نسخ رمز القناة"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {topicCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {hasUppercase && (
            <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
              انتبه: أسماء قنوات ntfy حساسة لحالة الحروف (الكبيرة تختلف عن الصغيرة). يُفضّل كتابتها كلها صغيرة.
            </p>
          )}

          {channelUrl && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2 py-1 text-[10px] dark:bg-slate-900/70">
              <span dir="ltr" className="truncate font-mono text-slate-600 dark:text-slate-300">
                {channelUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText(channelUrl, setUrlCopied)}
                className="shrink-0 font-bold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {urlCopied ? 'تم نسخ الرابط' : 'نسخ الرابط'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={pushTestBusy || !topicValid}
            onClick={() => void handleTestBackgroundPush()}
            className="w-full rounded-lg bg-emerald-600 px-2.5 py-2 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {pushTestBusy ? 'جاري الإرسال...' : 'إرسال اختبار فوري للهاتف'}
          </button>

          <button
            type="button"
            disabled={verifyBusy || !topicValid}
            onClick={() => void handleVerifyChannel()}
            className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-2 text-[11px] font-bold text-indigo-800 transition hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-200"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>{verifyBusy ? 'جاري الفحص...' : 'فحص الاتصال بالقناة'}</span>
          </button>
        </div>

        {pushTestStatus && (
          <p
            className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold leading-relaxed ${
              pushTestStatus.ok
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            {pushTestStatus.text}
          </p>
        )}

        {verifyStatus && (
          <p
            className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold leading-relaxed ${
              verifyStatus.ok
                ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
            }`}
          >
            {verifyStatus.text}
          </p>
        )}

        {lastPushStatus && (
          <p className="text-[10px] opacity-70">
            آخر محاولة إرسال للهاتف:{' '}
            <strong>{lastPushStatus.ok ? `نجحت${lastTimeText ? ` • ${lastTimeText}` : ''}` : `فشلت (${lastPushStatus.error})`}</strong>
          </p>
        )}

        <div className="space-y-1 border-t border-indigo-200/70 pt-2 text-[10px] leading-relaxed text-slate-700 dark:border-indigo-800/60 dark:text-slate-300">
          <div className="font-extrabold">لماذا قد لا يصل الإشعار على الهاتف؟ تحقق من هذه النقاط:</div>
          <ol className="list-decimal space-y-0.5 pr-4">
            <li>في تطبيق <strong>ntfy</strong> اختر الخادم الافتراضي <strong>https://ntfy.sh</strong> ثم أدخل نفس الرمز <strong>مطابقاً بالحرف</strong>.</li>
            <li>في أندرويد: ادخل إعدادات الهاتف ← التطبيقات ← <strong>ntfy</strong> ← البطارية ← اختر <strong>بلا قيود (Unrestricted)</strong> حتى لا يقتله النظام في الخلفية.</li>
            <li>في إعدادات إشعارات <strong>ntfy</strong>: فعّل <strong>الأولوية القصوى (Max / Urgent)</strong> واختر نغمة رنين عالية مع تشغيل الاهتزاز وتجاوز «عدم الإزعاج».</li>
            <li>في آيفون (iOS): اسمح بالإشعارات لـ <strong>ntfy</strong> من الإعدادات وتأكد من عدم تفعيل نمط التركيز.</li>
            <li>الإشعار يُرسل من الجهاز الذي تسجّل منه الحركات؛ إذا كنت تستخدم جهازين مختلفين، أدخل <strong>نفس الرمز</strong> وفعّل المفتاح في الجهازين معاً.</li>
          </ol>
        </div>
      </div>
    </div>
  );
};
