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
import { computeDailyStatusSummary, formatCurrency } from '../utils/calculations';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const NAV_ITEMS_MAP: Record<
  NavSection,
  { id: NavSection; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }
> = {
  accounts: { id: 'accounts', label: 'حسابات المطبعة', icon: Wallet },
  invoice: { id: 'invoice', label: 'الفاتورة', icon: FileText },
  invoices: { id: 'invoices', label: 'سجل الفواتير', icon: ReceiptText },
  delivery: { id: 'delivery', label: 'التوصيل والمناطق', icon: Truck },
  products: { id: 'products', label: 'المنتجات', icon: Package },
  customers: { id: 'customers', label: 'العملاء', icon: Users },
  employees: { id: 'employees', label: 'العاملين', icon: UserCog },
  appearance: { id: 'appearance', label: 'تحديد المظهر', icon: Palette },
};

export const DailyStatusCard: React.FC<{ variant?: 'sidebar' | 'bar' }> = ({ variant = 'sidebar' }) => {
  const { transactions, todayStr, appLayout } = useApp();

  // Strictly today's exact YYYY-MM-DD cashflow — auto-resets to 0 on every new day
  const todayStats = useMemo(
    () => computeDailyStatusSummary(transactions, todayStr),
    [transactions, todayStr]
  );

  const customStyle: React.CSSProperties = {
    ...(appLayout.statusBarBg ? { backgroundColor: appLayout.statusBarBg } : {}),
    ...(appLayout.statusBarTextColor ? { color: appLayout.statusBarTextColor } : {}),
  };

  if (variant === 'bar') {
    return (
      <div
        data-testid="daily-status-bar"
        className="no-print border-t border-slate-200/90 bg-white/95 px-3 py-2 backdrop-blur-md sm:px-5 dark:border-slate-800 dark:bg-slate-900/95"
        style={customStyle}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold">
            <span>حالة شغل اليوم</span>
            <span className="kp-tabular opacity-65">{todayStr}</span>
            {todayStats.isFreshDay && (
              <span className="opacity-70">· يوم جديد (0)</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1 font-bold" style={{ color: appLayout.successColor }}>
              <TrendingUp className="h-3.5 w-3.5" />
              <span>الدخل:</span>
              <span className="kp-tabular">{formatCurrency(todayStats.income)}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-bold" style={{ color: appLayout.dangerColor }}>
              <TrendingDown className="h-3.5 w-3.5" />
              <span>الخرج:</span>
              <span className="kp-tabular">{formatCurrency(todayStats.expense)}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-extrabold">
              <span>الصافي:</span>
              <span
                className="kp-tabular"
                style={todayStats.net < 0 ? { color: appLayout.dangerColor } : undefined}
              >
                {formatCurrency(todayStats.net)}
              </span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="daily-status-card"
      className="m-3 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/80"
      style={customStyle}
    >
      <div className="flex items-center justify-between text-xs font-bold">
        <span>حالة شغل اليوم فقط</span>
        <span className="kp-tabular text-[11px] font-medium opacity-70">
          {todayStr}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold" style={{ color: appLayout.successColor }}>
            <TrendingUp className="h-3.5 w-3.5" />
            دخل اليوم
          </span>
          <span
            data-testid="daily-income-value"
            className="kp-tabular font-bold"
            style={{ color: appLayout.successColor }}
          >
            {formatCurrency(todayStats.income)}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold" style={{ color: appLayout.dangerColor }}>
            <TrendingDown className="h-3.5 w-3.5" />
            خرج اليوم
          </span>
          <span
            data-testid="daily-expense-value"
            className="kp-tabular font-bold"
            style={{ color: appLayout.dangerColor }}
          >
            {formatCurrency(todayStats.expense)}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 text-xs dark:border-slate-700">
          <span className="font-bold">صافي اليوم</span>
          <span
            data-testid="daily-net-value"
            className="kp-tabular font-extrabold"
            style={todayStats.net < 0 ? { color: appLayout.dangerColor } : undefined}
          >
            {formatCurrency(todayStats.net)}
          </span>
        </div>

        {todayStats.isFreshDay && (
          <p className="text-[10px] font-semibold opacity-65">
            تم تصفير العداد تلقائياً لبداية يوم جديد ({todayStr}).
          </p>
        )}
      </div>
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    activeSection,
    setActiveSection,
    theme,
    appLayout,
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

  const orderedNavItems = useMemo(
    () => appLayout.navOrder.map((id) => NAV_ITEMS_MAP[id]).filter(Boolean),
    [appLayout.navOrder]
  );

  const isHorizontal = appLayout.navPosition === 'top' || appLayout.navPosition === 'bottom';
  const sideClass = appLayout.navPosition === 'left' ? 'left-0 border-r' : 'right-0 border-l';

  const handleNav = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div
      className="kp-sidebar-surface flex h-full w-64 flex-col justify-between overflow-y-auto border-slate-200 dark:border-slate-800"
      style={{
        backgroundColor: theme.sidebarColor,
        ...(appLayout.sidebarTextColor ? { color: appLayout.sidebarTextColor } : {}),
      }}
    >
      <div>
        {/* Brand Header */}
        {appLayout.showBrandHeader && (
          <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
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
                <p className="truncate text-[11px] opacity-65">
                  إدارة المطبعة والحسابات
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة"
              className="flex h-8 w-8 items-center justify-center rounded-lg opacity-70 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {appLayout.showDailyStatusCard && appLayout.dailyStatusPosition === 'sidebar-top' && (
          <DailyStatusCard />
        )}

        {/* Navigation Links */}
        <nav aria-label="الأقسام الرئيسية" className="mt-3 space-y-1 px-3">
          {orderedNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
                style={
                  isActive
                    ? { backgroundColor: theme.accentColor }
                    : appLayout.sidebarTextColor
                    ? { color: appLayout.sidebarTextColor }
                    : undefined
                }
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

        {/* Cloud Sync Block */}
        {appLayout.showCloudSyncBox && (
          <div className="mx-3 mt-4 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
            {user ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Cloud className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {syncBusy
                        ? 'جاري الحفظ...'
                        : cloudSynced
                        ? 'مزامنة تلقائية مفعّلة'
                        : 'جاري الاتصال...'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void saveAllNow()}
                      title="تحديث ومزامنة الآن"
                      aria-label="تحديث ومزامنة الآن"
                      className="flex items-center justify-center rounded-lg p-1 opacity-70 transition hover:bg-slate-100 hover:opacity-100 disabled:opacity-40 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutCloud()}
                      title="تسجيل الخروج"
                      aria-label="تسجيل الخروج من السحابة"
                      className="flex items-center justify-center rounded-lg p-1 opacity-70 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="truncate text-[11px] opacity-65">{user.email}</p>
                {lastSavedText && (
                  <p className="kp-tabular text-[10px] opacity-55">آخر حفظ: {lastSavedText}</p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold opacity-80">
                  <CloudOff className="h-4 w-4 shrink-0 opacity-60" />
                  <span>حفظ تلقائي على الجهاز</span>
                </div>
                {lastSavedText && (
                  <p className="kp-tabular text-[10px] opacity-55">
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
                <p className="text-[10px] leading-relaxed opacity-60">
                  بعد الدخول مرة واحدة يظل الحساب متصلاً وتُرفع بياناتك تلقائياً.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Today-Only Live Summary (strictly auto-resets on every new day) */}
      {appLayout.showDailyStatusCard && appLayout.dailyStatusPosition === 'sidebar-bottom' && (
        <DailyStatusCard />
      )}
    </div>
  );

  // Horizontal Navigation Bar when navPosition is 'top' or 'bottom'
  if (isHorizontal) {
    return (
      <>
        <nav
          aria-label="التنقل الرئيسي"
          className={`no-print kp-sidebar-surface z-20 flex items-center gap-1.5 overflow-x-auto px-3 py-2 shadow-sm ${
            appLayout.navPosition === 'bottom'
              ? 'sticky bottom-0 border-t'
              : 'border-b'
          } border-slate-200 dark:border-slate-800`}
          style={{
            backgroundColor: theme.sidebarColor,
            ...(appLayout.sidebarTextColor ? { color: appLayout.sidebarTextColor } : {}),
          }}
        >
          {orderedNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  isActive ? 'text-white shadow-sm' : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
                style={
                  isActive
                    ? { backgroundColor: theme.accentColor }
                    : appLayout.sidebarTextColor
                    ? { color: appLayout.sidebarTextColor }
                    : undefined
                }
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  {...(!isActive ? { style: { color: theme.iconColor } } : {})}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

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
  }

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`no-print hidden border-slate-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 dark:border-slate-800 ${
          appLayout.navPosition === 'left' ? 'border-r' : 'border-l'
        }`}
      >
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
