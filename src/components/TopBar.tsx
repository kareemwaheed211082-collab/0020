import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  Eye,
  FilePlus2,
  Menu,
  Moon,
  Save,
  Smartphone,
  Sun,
  UserCheck,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TopBarShortcutId } from '../utils/designSettings';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from '../utils/notifications';
import { PushNotificationSetupPanel } from './PushNotificationSetupPanel';
import { PWAInstallButton } from './PWAWidgets';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

type AlertFilter = 'all' | 'unseen' | 'seen';

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    now,
    theme,
    appLayout,
    openNewInvoice,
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
    isAlarmRinging,
    stopAlarm,
    testContinuousAlarm,
  } = useApp();

  const [showAlerts, setShowAlerts] = useState(false);
  const [showAlarmSetup, setShowAlarmSetup] = useState(false);
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all');
  const [savingAll, setSavingAll] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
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

  const densityClass =
    appLayout.topBarDensity === 'compact'
      ? 'py-1.5 px-2.5 sm:px-4'
      : appLayout.topBarDensity === 'spacious'
      ? 'py-3 px-4 sm:px-6'
      : 'py-2 px-3 sm:px-5';

  const headerStyle: React.CSSProperties = {
    ...(appLayout.topBarBg ? { backgroundColor: appLayout.topBarBg } : {}),
    ...(appLayout.topBarTextColor ? { color: appLayout.topBarTextColor } : {}),
    ...(appLayout.topBarBorderColor ? { borderBottomColor: appLayout.topBarBorderColor } : {}),
  };

  const renderShortcut = (id: TopBarShortcutId) => {
    switch (id) {
      case 'newInvoice':
        if (!appLayout.showNewInvoiceShortcut) return null;
        return (
          <button
            key="newInvoice"
            type="button"
            onClick={openNewInvoice}
            aria-label="عمل فاتورة جديدة"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100 sm:px-3 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>فاتورة جديدة</span>
          </button>
        );

      case 'expense':
        if (!appLayout.showExpenseShortcut) return null;
        return (
          <button
            key="expense"
            type="button"
            onClick={() => setShowQuickExpense(true)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 transition hover:bg-rose-100 sm:px-3 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>خارج من الخزنة</span>
          </button>
        );

      case 'attendance':
        if (!appLayout.showAttendanceShortcut) return null;
        return (
          <button
            key="attendance"
            type="button"
            onClick={() => setShowQuickCheckOut(true)}
            aria-label="حضور وانصراف العاملين"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 sm:px-3 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>حضور وانصراف</span>
          </button>
        );

      case 'advance':
        if (!appLayout.showAdvanceShortcut) return null;
        return (
          <button
            key="advance"
            type="button"
            onClick={() => setShowQuickAdvance(true)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 sm:px-3 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>سلفة</span>
          </button>
        );

      case 'save':
        if (!appLayout.showSaveShortcut) return null;
        return (
          <button
            key="save"
            type="button"
            disabled={savingAll || syncBusy}
            onClick={() => void handleGlobalSave()}
            aria-label="حفظ كل البيانات"
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1 text-xs font-extrabold text-white shadow-sm transition hover:opacity-90 disabled:opacity-70 sm:px-4 ${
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
        );
    }
  };

  return (
    <header
      className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      style={headerStyle}
    >
      <div className={`flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 ${densityClass}`}>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="فتح القائمة الجانبية"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            {appLayout.showClock && (
              <div className="min-w-0">
                <div className="kp-tabular truncate text-xs font-bold sm:text-sm">
                  {timeText}
                </div>
                <div className="truncate text-[10px] opacity-65 sm:text-[11px]">
                  {dateText}
                </div>
              </div>
            )}
          </div>

          {/* Mobile-only compact utility buttons right beside the clock */}
          <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
            {appLayout.showDarkModeToggle && (
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={theme.darkMode ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"
              >
                {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            )}
            {appLayout.showNotificationsButton && (
              <button
                type="button"
                onClick={() => setShowAlerts((v) => !v)}
                aria-label="مركز الإشعارات"
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"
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
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2">
          {isAlarmRinging && (
            <button
              type="button"
              onClick={() => stopAlarm()}
              className="inline-flex min-h-[38px] shrink-0 animate-pulse items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3 py-1 text-xs font-extrabold text-white shadow-md hover:bg-rose-700"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>إيقاف الرنين</span>
            </button>
          )}

          {appLayout.topBarShortcutOrder.map((shortcutId) => renderShortcut(shortcutId))}

          <PWAInstallButton />

          {appLayout.showDarkModeToggle && (
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={theme.darkMode ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
              title={theme.darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 transition hover:bg-slate-50 sm:flex dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          )}

          {appLayout.showNotificationsButton && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlerts((v) => !v)}
                aria-label="مركز الإشعارات"
                className="relative hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 transition hover:bg-slate-50 sm:flex dark:border-slate-700 dark:hover:bg-slate-800"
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
                  <div className="fixed left-3 right-3 top-16 z-50 w-auto rounded-2xl border border-slate-200 bg-white p-3.5 text-right text-slate-900 shadow-2xl sm:absolute sm:left-0 sm:right-auto sm:top-12 sm:w-96 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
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

                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      {permStatus === 'denied' && (
                        <p className="col-span-2 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                          الإشعارات محظورة حالياً من المتصفح — لتفعيلها افتح إعدادات الموقع في المتصفح واسمح بالإشعارات.
                        </p>
                      )}

                      {permStatus !== 'granted' && permStatus !== 'unsupported' && (
                        <button
                          type="button"
                          onClick={() => void handleEnableNotifications()}
                          className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:opacity-90"
                          style={{ backgroundColor: theme.accentColor }}
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          <span>تفعيل الإشعارات على شاشة الهاتف</span>
                        </button>
                      )}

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
                        <span>إعدادات وفحص إشعارات الهاتف المغلق</span>
                      </button>
                    </div>

                    {showAlarmSetup && (
                      <div className="mt-2.5">
                        <PushNotificationSetupPanel compact />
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
                    <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto pl-0.5">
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
          )}
        </div>
      </div>
    </header>
  );
};
