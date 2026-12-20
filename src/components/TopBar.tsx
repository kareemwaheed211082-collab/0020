import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  Copy,
  Eye,
  Menu,
  Moon,
  RefreshCw,
  Save,
  Smartphone,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  generatePrivatePushTopic,
  isValidPushTopic,
  type AlarmToneStyle,
} from '../utils/alarmEngine';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from '../utils/notifications';
import { PWAInstallButton } from './PWAWidgets';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

type AlertFilter = 'all' | 'unseen' | 'seen';

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    now,
    theme,
    toggleDarkMode,
    updateTheme,
    alerts,
    unseenAlertsCount,
    markAlertSeen,
    markAllAlertsSeen,
    setShowQuickExpense,
    setShowQuickAdvance,
    setShowQuickCheckOut,
    triggerAlert,
    saveAllNow,
    syncBusy,
    alarmSettings,
    updateAlarmSettings,
    isAlarmRinging,
    stopAlarm,
    testContinuousAlarm,
    sendTestBackgroundPush,
    wakeLockActive,
  } = useApp();

  const [showAlerts, setShowAlerts] = useState(false);
  const [showAlarmSetup, setShowAlarmSetup] = useState(false);
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all');
  const [savingAll, setSavingAll] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [pushTestBusy, setPushTestBusy] = useState(false);
  const [pushTestStatus, setPushTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [topicCopied, setTopicCopied] = useState(false);
  const [permStatus, setPermStatus] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionStatus()
  );

  const handleGlobalSave = async () => {
    setSavingAll(true);
    try {
      await saveAllNow();
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2400);
    } finally {
      setSavingAll(false);
    }
  };

  useEffect(() => {
    if (showAlerts) {
      setPermStatus(getNotificationPermissionStatus());
    }
  }, [showAlerts]);

  const dateText = now.toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeText = now.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setPermStatus(res);
    if (res === 'granted') {
      updateTheme({ browserAlerts: true, soundAlerts: true });
      void triggerAlert(
        'تم تفعيل إشعارات الشاشة',
        'ستصلك إشعارات على شاشة الهاتف مع أزرار «تمت المشاهدة» و«فتح التطبيق».',
        'income',
        false
      );
    } else if (res === 'denied') {
      updateTheme({ browserAlerts: false });
    }
  };

  const handleTestNotification = async () => {
    if (permStatus !== 'granted') {
      const res = await requestNotificationPermission();
      setPermStatus(res);
      if (res === 'granted') {
        updateTheme({ browserAlerts: true, soundAlerts: true });
      }
    }
    if (isAlarmRinging) {
      stopAlarm();
      return;
    }
    await testContinuousAlarm();
  };

  const handleGenerateTopic = () => {
    const newTopic = generatePrivatePushTopic();
    updateAlarmSettings({ backgroundPushTopic: newTopic });
    setPushTestStatus(null);
  };

  const handleCopyTopic = async () => {
    const topic = alarmSettings.backgroundPushTopic.trim();
    if (!topic) return;
    try {
      await navigator.clipboard.writeText(topic);
      setTopicCopied(true);
      window.setTimeout(() => setTopicCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTestBackgroundPush = async () => {
    setPushTestBusy(true);
    setPushTestStatus(null);
    try {
      const res = await sendTestBackgroundPush();
      if (res.ok) {
        setPushTestStatus({
          ok: true,
          text: 'تم الإرسال الفوري للهاتف بنجاح! إذا لم يصلك تأكد من الاشتراك في نفس الرمز بتطبيق ntfy.',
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

  const filteredAlerts = alerts.filter((a) => {
    if (alertFilter === 'unseen') return !a.seen;
    if (alertFilter === 'seen') return Boolean(a.seen);
    return true;
  });

  const formatSeenTime = (iso?: string) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return '';
    }
  };

  const renderPermissionBadge = () => {
    if (permStatus === 'granted') {
      return (
        <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          إشعارات الشاشة مفعّلة
        </span>
      );
    }
    if (permStatus === 'denied') {
      return (
        <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          محظورة من المتصفح
        </span>
      );
    }
    if (permStatus === 'unsupported') {
      return (
        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          غير مدعومة بهذا المتصفح
        </span>
      );
    }
    return (
      <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        تحتاج تفعيل
      </span>
    );
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="فتح القائمة الجانبية"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="kp-tabular truncate text-xs font-bold text-slate-900 sm:text-sm dark:text-slate-100">
                {timeText}
              </div>
              <div className="truncate text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                {dateText}
              </div>
            </div>
          </div>

          {/* Mobile-only compact utility buttons right beside the clock */}
          <div className="flex items-center gap-1.5 sm:hidden shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={theme.darkMode ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              aria-label="مركز الإشعارات"
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              {theme.soundAlerts ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4 text-slate-400" />
              )}
              {unseenAlertsCount > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {Math.min(unseenAlertsCount, 99)}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:overflow-visible sm:gap-2">
          {/* Emergency quick stop button whenever persistent alarm is ringing */}
          {isAlarmRinging && (
            <button
              type="button"
              onClick={() => stopAlarm()}
              className="inline-flex min-h-[38px] animate-pulse items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-rose-600 px-3 py-1 text-xs font-extrabold text-white shadow-md hover:bg-rose-700"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>إيقاف الرنين</span>
            </button>
          )}

          {/* Quick Shortcut: Outgoing cash / Expense */}
          <button
            type="button"
            onClick={() => setShowQuickExpense(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-2.5 sm:px-3 py-1 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>خارج من الخزنة</span>
          </button>

          {/* Quick Shortcut: Combined Attendance Check-In & Check-Out (right beside Advance in RTL) */}
          <button
            type="button"
            onClick={() => setShowQuickCheckOut(true)}
            aria-label="حضور وانصراف العاملين"
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 sm:px-3 py-1 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>حضور وانصراف</span>
          </button>

          {/* Quick Shortcut: Salary Advance */}
          <button
            type="button"
            onClick={() => setShowQuickAdvance(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-2.5 sm:px-3 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>سلفة</span>
          </button>

          {/* Fixed always-visible global Save button */}
          <button
            type="button"
            disabled={savingAll || syncBusy}
            onClick={() => void handleGlobalSave()}
            aria-label="حفظ كل البيانات"
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3 sm:px-4 py-1 text-xs font-extrabold text-white shadow-sm transition hover:opacity-90 disabled:opacity-70 ${
              justSaved ? 'bg-emerald-600' : ''
            }`}
            style={!justSaved ? { backgroundColor: theme.accentColor } : undefined}
          >
            {justSaved ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>تم الحفظ</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>{savingAll ? 'جاري الحفظ...' : 'حفظ'}</span>
              </>
            )}
          </button>

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Desktop Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={theme.darkMode ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
            title={theme.darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Advanced Notifications Center */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              aria-label="مركز الإشعارات"
              className="hidden sm:flex relative h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme.soundAlerts ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4 text-slate-400" />
              )}
              {unseenAlertsCount > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {Math.min(unseenAlertsCount, 99)}
                </span>
              )}
            </button>

            {showAlerts && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowAlerts(false)}
                  aria-hidden="true"
                />
                <div className="fixed left-3 right-3 top-16 z-50 w-auto rounded-2xl border border-slate-200 bg-white p-3.5 text-right shadow-2xl sm:absolute sm:left-0 sm:right-auto sm:top-12 sm:w-96 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-extrabold">مركز الإشعارات</h3>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {renderPermissionBadge()}
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          ({unseenAlertsCount} غير مقروء)
                        </span>
                      </div>
                    </div>

                    {unseenAlertsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllAlertsSeen()}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>قراءة الكل</span>
                      </button>
                    )}
                  </div>

                  {/* Quick Notification Controls */}
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    {permStatus === 'denied' && (
                      <p className="col-span-2 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                        الإشعارات محظورة حالياً من المتصفح — لتفعيلها افتح إعدادات الموقع في المتصفح واسمح بالإشعارات.
                      </p>
                    )}

                    {permStatus !== 'granted' && permStatus !== 'unsupported' ? (
                      <button
                        type="button"
                        onClick={() => void handleEnableNotifications()}
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:opacity-90"
                        style={{ backgroundColor: theme.accentColor }}
                      >
                        <BellRing className="h-3.5 w-3.5" />
                        <span>تفعيل الإشعارات على شاشة الهاتف</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => updateTheme({ soundAlerts: !theme.soundAlerts })}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                        theme.soundAlerts
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      الصوت: {theme.soundAlerts ? 'مفعل' : 'مكتوم'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleTestNotification()}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90 ${
                        isAlarmRinging
                          ? 'bg-rose-600 hover:bg-rose-700'
                          : 'bg-slate-900 dark:bg-slate-100 dark:text-slate-900'
                      }`}
                    >
                      {isAlarmRinging ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          <span>إيقاف الرنين</span>
                        </>
                      ) : (
                        <>
                          <BellRing className="h-3.5 w-3.5" />
                          <span>تجربة الرنين</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAlarmSetup((v) => !v)}
                      className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                        showAlarmSetup
                          ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>إعدادات الرنين المستمر والهاتف المغلق</span>
                    </button>
                  </div>

                  {showAlarmSetup && (
                    <div className="mt-2.5 max-h-[42vh] space-y-2.5 overflow-y-auto rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 text-[11px] dark:border-indigo-800/60 dark:bg-indigo-950/25">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          <Volume2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                          <span>الرنين والاهتزاز المتكرر</span>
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

                      <div className="space-y-2 border-t border-indigo-200/70 pt-2 dark:border-indigo-800/60">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          <Smartphone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>استلام الإشعار والتطبيق مغلق</span>
                        </div>

                        <p className="text-[10px] leading-relaxed text-slate-600 dark:text-slate-300">
                          المتصفحات لا تسمح بإبقاء الرنين اللانهائي بعد إغلاق التطبيق بالكامل. لتصلك الإشعارات فوراً وشاشة الهاتف مغلقة بصوت رنين عالي، اربط رمز قناة خاص مع تطبيق <strong>ntfy</strong> المجاني على هاتفك:
                        </p>

                        <ol className="list-decimal space-y-0.5 pr-4 text-[10px] text-slate-700 dark:text-slate-300">
                          <li>اضغط «توليد رمز خاص» وانسخه.</li>
                          <li>ثبّت تطبيق <strong>ntfy</strong> على الهاتف واشترك في نفس الرمز.</li>
                          <li>من إعدادات إشعارات <strong>ntfy</strong> بالهاتف اختر نغمة رنين عالية واهتزاز قوي.</li>
                        </ol>

                        <label className="flex cursor-pointer flex-nowrap items-center justify-between gap-2 font-bold">
                          <span className="min-w-0">تفعيل الإرسال الفوري للهاتف</span>
                          <input
                            type="checkbox"
                            checked={alarmSettings.backgroundPushEnabled}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              if (checked && !isValidPushTopic(alarmSettings.backgroundPushTopic)) {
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

                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            dir="ltr"
                            value={alarmSettings.backgroundPushTopic}
                            onChange={(e) =>
                              updateAlarmSettings({ backgroundPushTopic: e.target.value })
                            }
                            placeholder="kp-xxxxxxxxxxxxxx"
                            aria-label="رمز قناة إشعارات الهاتف"
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={handleGenerateTopic}
                            title="توليد رمز خاص"
                            aria-label="توليد رمز خاص"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyTopic()}
                            title="نسخ الرمز"
                            aria-label="نسخ رمز القناة"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {topicCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={pushTestBusy}
                          onClick={() => void handleTestBackgroundPush()}
                          className="w-full rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {pushTestBusy ? 'جاري الإرسال...' : 'إرسال اختبار فوري للهاتف المغلق'}
                        </button>

                        {pushTestStatus && (
                          <p
                            className={`rounded-lg px-2 py-1 text-[10px] font-bold leading-snug ${
                              pushTestStatus.ok
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}
                          >
                            {pushTestStatus.text}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Filter Tabs */}
                  <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-800">
                    {(
                      [
                        ['all', `الكل (${alerts.length})`],
                        ['unseen', `غير مقروء (${unseenAlertsCount})`],
                        ['seen', `شوفتها (${alerts.length - unseenAlertsCount})`],
                      ] as Array<[AlertFilter, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAlertFilter(key)}
                        className={`rounded-lg py-1 transition ${
                          alertFilter === key
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Alerts List */}
                  <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto pl-0.5">
                    {filteredAlerts.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        لا توجد إشعارات في هذا التصنيف.
                      </p>
                    ) : (
                      filteredAlerts.slice(0, 20).map((a) => {
                        const isSeen = Boolean(a.seen);
                        return (
                          <div
                            key={a.id}
                            className={`rounded-xl border p-2.5 transition ${
                              isSeen
                                ? 'border-slate-100 bg-slate-50/70 opacity-85 dark:border-slate-800 dark:bg-slate-800/40'
                                : 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-800/70 dark:bg-indigo-950/30'
                            }`}
                          >
                            <div className="w-full text-right">
                              <div className="flex w-full items-center justify-start gap-1.5">
                                {!isSeen && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                                )}
                                <div className="truncate text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                  {a.title}
                                </div>
                              </div>
                              <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                                {a.message}
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-1.5 text-[10px] dark:border-slate-700/60">
                              <span className="kp-tabular text-slate-500 dark:text-slate-400">
                                {isSeen
                                  ? `تمت المشاهدة${a.seenAt ? ` • ${formatSeenTime(a.seenAt)}` : ''}`
                                  : 'جديد — لم تُشاهد بعد'}
                              </span>

                              <button
                                type="button"
                                onClick={() => void markAlertSeen(a.id, !isSeen)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                                  isSeen
                                    ? 'bg-slate-200/70 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                }`}
                              >
                                {isSeen ? (
                                  <>
                                    <Eye className="h-3 w-3" />
                                    <span>إرجاع كجديد</span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span>شوفتها</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
