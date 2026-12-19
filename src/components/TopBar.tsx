import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  FilePlus2,
  Menu,
  MessageCircle,
  Moon,
  Printer,
  Save,
  Sun,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { requestNotificationPermission } from '../utils/notifications';
import { PWAInstallButton } from './PWAWidgets';

export interface InvoiceToolbarActions {
  onSave: () => void;
  onNew: () => void;
  onWhatsApp: () => void;
  onPrint: () => void;
  saving?: boolean;
  sharing?: boolean;
}

interface TopBarProps {
  onOpenMobileMenu: () => void;
  invoiceActions: InvoiceToolbarActions | null;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu, invoiceActions }) => {
  const {
    now,
    activeSection,
    setActiveSection,
    theme,
    toggleDarkMode,
    updateTheme,
    alerts,
    setShowQuickExpense,
    setShowQuickAdvance,
    triggerAlert,
  } = useApp();

  const [showAlerts, setShowAlerts] = useState(false);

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
    if (res === 'granted') {
      updateTheme({ browserAlerts: true, soundAlerts: true });
      void triggerAlert('تم تفعيل الإشعارات', 'ستصلك تنبيهات عالية وفورية عند أي حركة جديدة.', 'income', false);
    } else if (res === 'denied') {
      updateTheme({ browserAlerts: false });
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      {/* Row 1: Clock + Utilities + Quick Shortcuts (Expense, Advance, Save Invoice) */}
      <div className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="فتح القائمة الجانبية"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              aria-label="سجل التنبيهات"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              {theme.soundAlerts ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4 text-slate-400" />
              )}
              {alerts.length > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {Math.min(alerts.length, 99)}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:overflow-visible sm:gap-2">
          {/* Quick Shortcut: Outgoing cash / Expense */}
          <button
            type="button"
            onClick={() => setShowQuickExpense(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-2.5 sm:px-3 py-1 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>خارج من الخزنة</span>
          </button>

          {/* Quick Shortcut: Salary Advance */}
          <button
            type="button"
            onClick={() => setShowQuickAdvance(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-2.5 sm:px-3 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>سلفة</span>
          </button>

          {/* Always-visible Save Invoice button in Top Bar */}
          {activeSection !== 'invoice' && (
            <button
              type="button"
              onClick={() => setActiveSection('invoice')}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-2.5 sm:px-3 py-1 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              <Save className="h-3.5 w-3.5" />
              <span>حفظ فاتورة</span>
            </button>
          )}

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Desktop Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={theme.darkMode ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
            title={theme.darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="hidden sm:flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* High-Alert Notifications Dropdown (desktop button + shared dropdown) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              aria-label="سجل التنبيهات"
              className="hidden sm:flex relative h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme.soundAlerts ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4 text-slate-400" />
              )}
              {alerts.length > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {Math.min(alerts.length, 99)}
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
                <div className="fixed left-3 right-3 top-16 z-50 w-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:absolute sm:left-0 sm:right-auto sm:top-11 sm:w-80 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <h3 className="text-sm font-bold">التنبيهات الفورية</h3>
                    <button
                      type="button"
                      onClick={() => void handleEnableNotifications()}
                      className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      تفعيل إشعارات الهاتف
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>صوت التنبيه العالي</span>
                    <button
                      type="button"
                      onClick={() => updateTheme({ soundAlerts: !theme.soundAlerts })}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        theme.soundAlerts
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {theme.soundAlerts ? 'مفعل' : 'مكتوم'}
                    </button>
                  </div>
                  <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        لا توجد تنبيهات حالياً.
                      </p>
                    ) : (
                      alerts.slice(0, 10).map((a) => (
                        <div
                          key={a.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {a.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {a.message}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: The 4 Invoice Buttons directly in the Top Bar when on Invoice screen */}
      {activeSection === 'invoice' && invoiceActions && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-2 sm:px-5 dark:border-slate-800 dark:bg-slate-950/40">
          <span className="ml-1 hidden text-xs font-bold text-slate-500 sm:inline dark:text-slate-400">
            إجراءات الفاتورة:
          </span>

          <button
            type="button"
            disabled={invoiceActions.saving}
            onClick={invoiceActions.onSave}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: theme.accentColor }}
          >
            <Save className="h-4 w-4" />
            <span>{invoiceActions.saving ? 'جاري الحفظ...' : 'حفظ الفاتورة'}</span>
          </button>

          <button
            type="button"
            onClick={invoiceActions.onNew}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>فاتورة جديدة</span>
          </button>

          <button
            type="button"
            disabled={invoiceActions.sharing}
            onClick={invoiceActions.onWhatsApp}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{invoiceActions.sharing ? 'جاري التجهيز...' : 'نسخ وإرسال واتساب'}</span>
          </button>

          <button
            type="button"
            onClick={invoiceActions.onPrint}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة A4</span>
          </button>
        </div>
      )}
    </header>
  );
};
