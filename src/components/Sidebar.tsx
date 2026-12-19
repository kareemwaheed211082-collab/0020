import React, { useMemo } from 'react';
import {
  Cloud,
  CloudOff,
  FileText,
  LogOut,
  Package,
  Palette,
  ReceiptText,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavSection } from '../types';
import { computeCashflowSummary, formatCurrency } from '../utils/calculations';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'invoice', label: 'الفاتورة', icon: FileText },
  { id: 'invoices', label: 'سجل الفواتير', icon: ReceiptText },
  { id: 'delivery', label: 'التوصيل والمناطق', icon: Truck },
  { id: 'accounts', label: 'حسابات المطبعة', icon: Wallet },
  { id: 'products', label: 'المنتجات', icon: Package },
  { id: 'customers', label: 'العملاء', icon: Users },
  { id: 'employees', label: 'العاملين', icon: UserCog },
  { id: 'appearance', label: 'تحديد المظهر', icon: Palette },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    activeSection,
    setActiveSection,
    transactions,
    todayStr,
    theme,
    user,
    cloudSynced,
    syncBusy,
    lastSavedAt,
    signInCloud,
    signOutCloud,
    saveAllNow,
  } = useApp();

  const lastSavedText = useMemo(() => {
    if (!lastSavedAt) return '';
    try {
      return new Date(lastSavedAt).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return '';
    }
  }, [lastSavedAt]);

  // Strictly today's cashflow only (NOT the month)
  const todayStats = useMemo(
    () => computeCashflowSummary(transactions, todayStr),
    [transactions, todayStr]
  );

  const sideClass =
    theme.sidebarPosition === 'left'
      ? 'left-0 border-r'
      : 'right-0 border-l';

  const handleNav = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div
      className="kp-sidebar-surface flex h-full w-64 flex-col justify-between border-slate-200 dark:border-slate-800"
      style={{ backgroundColor: theme.sidebarColor }}
    >
      {/* Brand Header */}
      <div>
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/1_-_Copy_062fced5.jpg"
              alt="شعار مطبعة كريم"
              referrerPolicy="no-referrer"
              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-sm"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold leading-tight">
                {theme.invoiceConfig.shopTitle || 'مطبعة كريم'}
              </h1>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                إدارة المطبعة والحسابات
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="إغلاق القائمة"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="الأقسام الرئيسية" className="mt-3 space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
                }`}
                style={isActive ? { backgroundColor: theme.accentColor } : undefined}
              >
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  {...(!isActive ? { style: { color: theme.iconColor } } : {})}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Cloud Sync Block — Automatic Cloud Persistence */}
        <div className="mx-3 mt-4 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          {user ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 min-w-0">
                  <Cloud className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {syncBusy
                      ? 'جاري الحفظ...'
                      : cloudSynced
                      ? 'مزامنة تلقائية مفعّلة'
                      : 'جاري الاتصال...'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={() => void saveAllNow()}
                    title="تحديث ومزامنة الآن"
                    aria-label="تحديث ومزامنة الآن"
                    className="flex items-center justify-center rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOutCloud()}
                    title="تسجيل الخروج"
                    aria-label="تسجيل الخروج من السحابة"
                    className="flex items-center justify-center rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
              {lastSavedText && (
                <p className="kp-tabular text-[10px] text-slate-400 dark:text-slate-500">
                  آخر حفظ: {lastSavedText}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <CloudOff className="h-4 w-4 shrink-0 text-slate-400" />
                <span>حفظ تلقائي على الجهاز</span>
              </div>
              {lastSavedText && (
                <p className="kp-tabular text-[10px] text-slate-400 dark:text-slate-500">
                  آخر حفظ محلي: {lastSavedText}
                </p>
              )}
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => void signInCloud()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: theme.accentColor }}
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>{syncBusy ? 'جاري الربط...' : 'دخول مرة واحدة للمزامنة'}</span>
              </button>
              <p className="text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
                بعد الدخول مرة واحدة يظل الحساب متصلاً وتُرفع بياناتك تلقائياً.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Today-Only Live Summary (Strictly Today, NOT Month) */}
      <div className="m-3 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
          <span>حالة شغل اليوم فقط</span>
          <span className="kp-tabular text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {todayStr}
          </span>
        </div>

        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
              <TrendingUp className="h-3.5 w-3.5" />
              دخل اليوم
            </span>
            <span className="kp-tabular font-bold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(todayStats.income)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-semibold">
              <TrendingDown className="h-3.5 w-3.5" />
              خرج اليوم
            </span>
            <span className="kp-tabular font-bold text-rose-700 dark:text-rose-400">
              {formatCurrency(todayStats.expense)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 text-xs dark:border-slate-700">
            <span className="font-bold text-slate-800 dark:text-slate-100">صافي اليوم</span>
            <span
              className={`kp-tabular font-extrabold ${
                todayStats.net >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(todayStats.net)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className={`no-print hidden lg:flex lg:shrink-0 lg:sticky lg:top-0 lg:h-screen ${theme.sidebarPosition === 'left' ? 'border-r' : 'border-l'} border-slate-200 dark:border-slate-800`}>
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className={`fixed top-0 bottom-0 z-10 shadow-2xl ${sideClass}`}>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
