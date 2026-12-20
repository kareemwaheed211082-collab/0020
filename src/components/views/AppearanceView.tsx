import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Moon,
  Palette,
  Printer,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InvoiceSectionId, NavSection } from '../../types';
import {
  compressImageFileToDataUrl,
  INVOICE_STUDIO_PRESETS,
  PAPER_SIZE_LIST,
  PAPER_SIZES,
  type AccountsKpiId,
  type AccountsSectionId,
  type DailyStatusPosition,
  type InvoiceFontFamily,
  type NavPosition,
  type PaperSizeId,
  type TopBarShortcutId,
  type TotalsRowId,
} from '../../utils/designSettings';
import { requestNotificationPermission } from '../../utils/notifications';
import { PushNotificationSetupPanel } from '../PushNotificationSetupPanel';
import { InvoicePrintable } from './InvoicePrintable';

type StudioTab = 'app' | 'invoice' | 'alerts';

const SECTION_LABELS: Record<InvoiceSectionId, string> = {
  header: 'ترويسة المطبعة واللوجو',
  customer: 'بيانات العميل والبائع',
  items: 'جدول الأصناف والكميات',
  totals: 'الإجمالي والسداد والملاحظات',
  footer: 'التوقيع والختم والتذييل',
};

const TOTALS_ROW_LABELS: Record<TotalsRowId, string> = {
  subtotal: 'المجموع الفرعي',
  discount: 'الخصم',
  delivery: 'رسوم التوصيل',
  total: 'إجمالي الحساب',
  paid: 'المدفوع',
  remaining: 'المتبقي (مديونية)',
};

const NAV_LABELS: Record<NavSection, string> = {
  accounts: 'حسابات المطبعة',
  invoice: 'الفاتورة',
  invoices: 'سجل الفواتير',
  delivery: 'التوصيل والمناطق',
  products: 'المنتجات',
  customers: 'العملاء',
  employees: 'العاملين',
  appearance: 'تحديد المظهر',
};

const SHORTCUT_LABELS: Record<TopBarShortcutId, string> = {
  newInvoice: 'فاتورة جديدة',
  expense: 'خارج من الخزنة',
  attendance: 'حضور وانصراف',
  advance: 'سلفة',
  save: 'حفظ',
};

const ACCOUNTS_SECTION_LABELS: Record<AccountsSectionId, string> = {
  kpis: 'بطاقات الداخل والخارج وصافي الربح',
  addForm: 'نموذج إضافة حركة جديدة',
  ledger: 'جدول سجل الحركات المالية',
};

const ACCOUNTS_KPI_LABELS: Record<AccountsKpiId, string> = {
  income: 'إجمالي الداخل',
  expense: 'إجمالي الخارج والمصروفات',
  net: 'صافي الربح',
};

const PRESET_ACCENTS = [
  { label: 'أزرق كريم', hex: '#637EE7' },
  { label: 'نيلي عميق', hex: '#3730A3' },
  { label: 'أخضر زمردي', hex: '#059669' },
  { label: 'رمادي فحمي', hex: '#1E293B' },
  { label: 'عنابي دافئ', hex: '#9F1239' },
  { label: 'كهرماني', hex: '#D97706' },
];

const FONT_OPTIONS: Array<{ id: InvoiceFontFamily; label: string }> = [
  { id: 'Cairo', label: 'Cairo (افتراضي)' },
  { id: 'Tajawal', label: 'Tajawal' },
  { id: 'Almarai', label: 'Almarai' },
  { id: 'Tahoma', label: 'Tahoma' },
  { id: 'system-ui', label: 'خط النظام' },
];

function ColorField({
  label,
  value,
  fallback = '#ffffff',
  onChange,
  allowClear = false,
}: {
  label: string;
  value: string;
  fallback?: string;
  onChange: (hex: string) => void;
  allowClear?: boolean;
}) {
  const safeVal = /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
  return (
    <label className="block space-y-1 text-[11px] font-semibold">
      <span className="flex items-center justify-between gap-1">
        <span className="truncate">{label}</span>
        {allowClear && value && value !== 'transparent' && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onChange('');
            }}
            className="text-[10px] text-slate-400 hover:text-rose-600"
          >
            مسح
          </button>
        )}
      </span>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-800/70">
        <input
          type="color"
          value={safeVal}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span dir="ltr" className="kp-tabular truncate text-[10px] opacity-70">
          {value || 'تلقائي'}
        </span>
      </div>
    </label>
  );
}

function ReorderList<T extends string>({
  items,
  labels,
  onMove,
}: {
  items: T[];
  labels: Record<T, string>;
  onMove: (idx: number, dir: -1 | 1) => void;
}) {
  return (
    <div className="space-y-1.5">
      {items.map((id, idx) => (
        <div
          key={id}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800/70"
        >
          <span>
            {idx + 1}. {labels[id]}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => onMove(idx, -1)}
              aria-label={`رفع ${labels[id]}`}
              className="rounded-lg border border-slate-300 bg-white p-1 disabled:opacity-30 dark:border-slate-600 dark:bg-slate-900"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={idx === items.length - 1}
              onClick={() => onMove(idx, 1)}
              aria-label={`خفض ${labels[id]}`}
              className="rounded-lg border border-slate-300 bg-white p-1 disabled:opacity-30 dark:border-slate-600 dark:bg-slate-900"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const next = [...list];
  const target = idx + dir;
  if (target < 0 || target >= next.length) return next;
  [next[idx], next[target]] = [next[target], next[idx]];
  return next;
}

export const AppearanceView: React.FC = () => {
  const {
    theme,
    updateTheme,
    updateInvoiceConfig,
    toggleDarkMode,
    resetTheme,
    invoiceStudio,
    updateInvoiceStudio,
    resetInvoiceStudio,
    appLayout,
    updateAppLayout,
    resetAppLayout,
    isAlarmRinging,
    stopAlarm,
    testContinuousAlarm,
    todayStr,
  } = useApp();

  const [tab, setTab] = useState<StudioTab>('invoice');
  const [imageError, setImageError] = useState('');

  const inv = theme.invoiceConfig;

  const handleResetAll = () => {
    resetTheme();
    resetInvoiceStudio();
    resetAppLayout();
  };

  const handleUploadImage = async (
    file: File | undefined,
    field: 'customLogoDataUrl' | 'bannerImageDataUrl' | 'watermarkDataUrl' | 'stampImageDataUrl',
    enableField?: 'showLogo' | 'showBannerImage' | 'showWatermark' | 'showStampImage'
  ) => {
    if (!file) return;
    setImageError('');
    try {
      const maxDim = field === 'bannerImageDataUrl' ? 1000 : field === 'watermarkDataUrl' ? 700 : 420;
      const dataUrl = await compressImageFileToDataUrl(file, maxDim, 0.82);
      updateInvoiceStudio({
        [field]: dataUrl,
        ...(enableField && enableField !== 'showLogo' ? { [enableField]: true } : {}),
      });
      if (enableField === 'showLogo') {
        updateInvoiceConfig({ showLogo: true });
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    }
  };

  const applyInvoicePreset = (presetId: string) => {
    const preset = INVOICE_STUDIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateInvoiceStudio(preset.studio);
    updateInvoiceConfig(preset.colors);
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">تحديد المظهر واستوديو الفاتورة</h2>
          <p className="text-xs opacity-65">
            تحكم كامل في تصميم ومقاس وألوان وصور الفاتورة، وموضع كل قسم ولون داخل البرنامج، وإشعارات الهاتف.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-200/75 p-1.5 dark:bg-slate-800">
        {(
          [
            ['invoice', 'مصمم الفاتورة الكامل', FileText],
            ['app', 'مظهر وتخطيط البرنامج', LayoutDashboard],
            ['alerts', 'الإشعارات والهاتف', BellRing],
          ] as Array<[StudioTab, string, React.ComponentType<{ className?: string }>]>
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              tab === key
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: FULL APP LAYOUT & THEME CUSTOMIZER */}
      {tab === 'app' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* App Colors */}
          <div className="kp-app-surface kp-app-surface-border space-y-4 border p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-extrabold">
                <Palette className="h-4 w-4 kp-icon-color" />
                <span>ألوان البرنامج بالكامل</span>
              </h3>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold dark:border-slate-700"
              >
                {theme.darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{theme.darkMode ? 'داكن' : 'فاتح'}</span>
              </button>
            </div>

            <div>
              <span className="mb-2 block text-xs font-bold">ألوان سريعة للمطبعة</span>
              <div className="flex flex-wrap gap-2">
                {PRESET_ACCENTS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    onClick={() => {
                      updateTheme({ accentColor: p.hex, iconColor: p.hex });
                      updateInvoiceConfig({ accentColor: p.hex, headerBg: p.hex });
                    }}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      theme.accentColor === p.hex
                        ? 'border-slate-900 dark:border-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: p.hex }} />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <ColorField label="اللون الأساسي" value={theme.accentColor} onChange={(v) => updateTheme({ accentColor: v })} />
              <ColorField label="لون الأيقونات" value={theme.iconColor} onChange={(v) => updateTheme({ iconColor: v })} />
              <ColorField label="خلفية البرنامج" value={theme.bgColor} onChange={(v) => updateTheme({ bgColor: v })} />
              <ColorField label="خلفية الكروت" value={theme.surfaceColor} onChange={(v) => updateTheme({ surfaceColor: v })} />
              <ColorField label="لون النصوص" value={theme.textColor} onChange={(v) => updateTheme({ textColor: v })} />
              <ColorField label="خلفية القائمة" value={theme.sidebarColor} onChange={(v) => updateTheme({ sidebarColor: v })} />
              <ColorField label="نص القائمة" value={appLayout.sidebarTextColor} fallback={theme.textColor} allowClear onChange={(v) => updateAppLayout({ sidebarTextColor: v })} />
              <ColorField label="لون الحدود" value={appLayout.borderColor} fallback="#e2e8f0" allowClear onChange={(v) => updateAppLayout({ borderColor: v })} />
              <ColorField label="خلفية الشريط العلوي" value={appLayout.topBarBg} fallback="#ffffff" allowClear onChange={(v) => updateAppLayout({ topBarBg: v })} />
              <ColorField label="نص الشريط العلوي" value={appLayout.topBarTextColor} fallback="#0f172a" allowClear onChange={(v) => updateAppLayout({ topBarTextColor: v })} />
              <ColorField label="حد الشريط العلوي" value={appLayout.topBarBorderColor} fallback="#e2e8f0" allowClear onChange={(v) => updateAppLayout({ topBarBorderColor: v })} />
              <ColorField label="خلفية شريط اليوم" value={appLayout.statusBarBg} fallback="#f8fafc" allowClear onChange={(v) => updateAppLayout({ statusBarBg: v })} />
              <ColorField label="نص شريط اليوم" value={appLayout.statusBarTextColor} fallback="#0f172a" allowClear onChange={(v) => updateAppLayout({ statusBarTextColor: v })} />
              <ColorField label="لون الدخل / النجاح" value={appLayout.successColor} onChange={(v) => updateAppLayout({ successColor: v })} />
              <ColorField label="لون المصروف / الخطر" value={appLayout.dangerColor} onChange={(v) => updateAppLayout({ dangerColor: v })} />
              <ColorField label="لون التحذير / الآجل" value={appLayout.warningColor} onChange={(v) => updateAppLayout({ warningColor: v })} />
            </div>
          </div>

          {/* Shape, Typography & Density */}
          <div className="kp-app-surface kp-app-surface-border space-y-4 border p-5">
            <h3 className="text-sm font-extrabold">الشكل العام والخطوط والمسافات</h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs font-bold">خط البرنامج</span>
                <select
                  value={appLayout.fontFamily}
                  onChange={(e) => updateAppLayout({ fontFamily: e.target.value as InvoiceFontFamily })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold">محاذاة النصوص</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {([['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']] as const).map(([a, l]) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateTheme({ textAlign: a })}
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        theme.textAlign === a ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>حجم الخط</span>
                  <span className="kp-tabular">{theme.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min="13"
                  max="19"
                  value={theme.fontSize}
                  onChange={(e) => updateTheme({ fontSize: Number(e.target.value) })}
                  className="mt-1 w-full accent-[#637EE7]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>حجم الأيقونات</span>
                  <span className="kp-tabular">{theme.iconSize || 18}px</span>
                </div>
                <input
                  type="range"
                  aria-label="حجم الأيقونات"
                  min="14"
                  max="26"
                  value={theme.iconSize || 18}
                  onChange={(e) => updateTheme({ iconSize: Number(e.target.value) })}
                  className="mt-1 w-full accent-[#637EE7]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>تدوير الكروت</span>
                  <span className="kp-tabular">{appLayout.cardRadiusPx}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="28"
                  value={appLayout.cardRadiusPx}
                  onChange={(e) => updateAppLayout({ cardRadiusPx: Number(e.target.value) })}
                  className="mt-1 w-full accent-[#637EE7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <span className="mb-1 block text-xs font-bold">ظل الكروت</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-800">
                  {([['none', 'بدون'], ['soft', 'ناعم'], ['elevated', 'بارز']] as const).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateAppLayout({ shadowStyle: v })}
                      className={`rounded-lg py-1.5 ${appLayout.shadowStyle === v ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold">المسافات الداخلية</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-800">
                  {([['compact', 'مضغوط'], ['normal', 'عادي'], ['comfortable', 'واسع']] as const).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateAppLayout({ contentDensity: v })}
                      className={`rounded-lg py-1.5 ${appLayout.contentDensity === v ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold">عرض الشاشة</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-800">
                  {([['narrow', 'مركز'], ['standard', 'قياسي'], ['full', 'كامل']] as const).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateAppLayout({ maxWidthMode: v })}
                      className={`rounded-lg py-1.5 ${appLayout.maxWidthMode === v ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div>
                <span className="mb-1 block text-xs font-bold">موضع القائمة الرئيسية</span>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
                  {(
                    [
                      ['right', 'يمين'],
                      ['left', 'يسار'],
                      ['top', 'أعلى'],
                      ['bottom', 'أسفل'],
                    ] as Array<[NavPosition, string]>
                  ).map(([pos, label]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => {
                        updateAppLayout({ navPosition: pos });
                        if (pos === 'right' || pos === 'left') {
                          updateTheme({ sidebarPosition: pos });
                        }
                      }}
                      className={`rounded-lg py-1.5 ${
                        appLayout.navPosition === pos ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold">موضع شريط «حالة شغل اليوم»</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-800">
                  {(
                    [
                      ['sidebar-bottom', 'أسفل القائمة'],
                      ['sidebar-top', 'أعلى القائمة'],
                      ['footer-bar', 'شريط سفلي كامل'],
                    ] as Array<[DailyStatusPosition, string]>
                  ).map(([pos, label]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => updateAppLayout({ dailyStatusPosition: pos })}
                      className={`rounded-lg py-1.5 ${
                        appLayout.dailyStatusPosition === pos ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-semibold sm:grid-cols-3">
                {(
                  [
                    ['showBrandHeader', 'شعار القائمة'],
                    ['showCloudSyncBox', 'صندوق المزامنة'],
                    ['showDailyStatusCard', 'حالة شغل اليوم'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={appLayout[key]}
                      onChange={(e) => updateAppLayout({ [key]: e.target.checked })}
                      className="h-4 w-4 accent-[#637EE7]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Navigation & Top Bar Reordering */}
          <div className="kp-app-surface kp-app-surface-border space-y-4 border p-5">
            <h3 className="text-sm font-extrabold">ترتيب أقسام القائمة الرئيسية</h3>
            <ReorderList
              items={appLayout.navOrder}
              labels={NAV_LABELS}
              onMove={(idx, dir) => updateAppLayout({ navOrder: moveItem(appLayout.navOrder, idx, dir) })}
            />
          </div>

          {/* Top Bar Shortcuts & Accounts Layout */}
          <div className="kp-app-surface kp-app-surface-border space-y-4 border p-5">
            <div>
              <h3 className="mb-2 text-sm font-extrabold">تخصيص الشريط العلوي وترتيب الاختصارات</h3>
              <div className="mb-3 grid grid-cols-2 gap-2 text-xs font-semibold sm:grid-cols-4">
                {(
                  [
                    ['showClock', 'الساعة'],
                    ['showNewInvoiceShortcut', 'فاتورة جديدة'],
                    ['showExpenseShortcut', 'خارج من الخزنة'],
                    ['showAttendanceShortcut', 'حضور وانصراف'],
                    ['showAdvanceShortcut', 'سلفة'],
                    ['showSaveShortcut', 'زر حفظ'],
                    ['showDarkModeToggle', 'داكن / فاتح'],
                    ['showNotificationsButton', 'الإشعارات'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={appLayout[key]}
                      onChange={(e) => updateAppLayout({ [key]: e.target.checked })}
                      className="h-4 w-4 accent-[#637EE7]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <ReorderList
                items={appLayout.topBarShortcutOrder}
                labels={SHORTCUT_LABELS}
                onMove={(idx, dir) =>
                  updateAppLayout({ topBarShortcutOrder: moveItem(appLayout.topBarShortcutOrder, idx, dir) })
                }
              />
            </div>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">تخطيط الصفحة الرئيسية (حسابات المطبعة)</h3>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold dark:bg-slate-800">
                  {([2, 3] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => updateAppLayout({ accountsKpiCols: cols })}
                      className={`rounded-md px-2 py-1 ${appLayout.accountsKpiCols === cols ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      {cols} أعمدة
                    </button>
                  ))}
                </div>
              </div>
              <ReorderList
                items={appLayout.accountsSectionOrder}
                labels={ACCOUNTS_SECTION_LABELS}
                onMove={(idx, dir) =>
                  updateAppLayout({ accountsSectionOrder: moveItem(appLayout.accountsSectionOrder, idx, dir) })
                }
              />
              <span className="block text-xs font-bold opacity-75">ترتيب بطاقات الداخل / الخارج / صافي الربح:</span>
              <ReorderList
                items={appLayout.accountsKpiOrder}
                labels={ACCOUNTS_KPI_LABELS}
                onMove={(idx, dir) =>
                  updateAppLayout({ accountsKpiOrder: moveItem(appLayout.accountsKpiOrder, idx, dir) })
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FULL INVOICE DESIGNER STUDIO */}
      {tab === 'invoice' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-4 xl:col-span-6">
            {/* Presets + Paper Size */}
            <div className="kp-app-surface kp-app-surface-border space-y-4 border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold">قوالب سريعة ومقاس الورق العالمي</h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-[11px] font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>تجربة الطباعة</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {INVOICE_STUDIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyInvoicePreset(preset.id)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold hover:border-indigo-400 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-paper-size" className="mb-1 block text-xs font-bold">
                    مقاس الورق العالمي
                  </label>
                  <select
                    id="inv-paper-size"
                    value={invoiceStudio.paperSize}
                    onChange={(e) => updateInvoiceStudio({ paperSize: e.target.value as PaperSizeId })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {PAPER_SIZE_LIST.map((spec) => (
                      <option key={spec.id} value={spec.id}>{spec.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-bold">اتجاه الورقة</span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => updateInvoiceStudio({ orientation: 'portrait' })}
                      className={`rounded-lg py-1.5 ${invoiceStudio.orientation === 'portrait' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      طولي
                    </button>
                    <button
                      type="button"
                      onClick={() => updateInvoiceStudio({ orientation: 'landscape' })}
                      className={`rounded-lg py-1.5 ${invoiceStudio.orientation === 'landscape' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}
                    >
                      عرضي
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-5 gap-y-3">
                <div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>هوامش</span>
                    <span className="kp-tabular">{invoiceStudio.marginMm} مم</span>
                  </div>
                  <input type="range" min="0" max="20" value={invoiceStudio.marginMm} onChange={(e) => updateInvoiceStudio({ marginMm: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>حشوة داخلية</span>
                    <span className="kp-tabular">{inv.paddingMm} مم</span>
                  </div>
                  <input type="range" min="2" max="20" value={inv.paddingMm} onChange={(e) => updateInvoiceConfig({ paddingMm: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>حجم الخط</span>
                    <span className="kp-tabular">{inv.fontSizePx}px</span>
                  </div>
                  <input type="range" min="10" max="18" value={inv.fontSizePx} onChange={(e) => updateInvoiceConfig({ fontSizePx: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>الزوايا</span>
                    <span className="kp-tabular">{invoiceStudio.borderRadiusPx}px</span>
                  </div>
                  <input type="range" min="0" max="24" value={invoiceStudio.borderRadiusPx} onChange={(e) => updateInvoiceStudio({ borderRadiusPx: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-xs font-bold">خط الفاتورة</span>
                  <select
                    value={invoiceStudio.fontFamily}
                    onChange={(e) => updateInvoiceStudio({ fontFamily: e.target.value as InvoiceFontFamily })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold">
                    <span>تباعد خلايا الجدول</span>
                    <span className="kp-tabular">{invoiceStudio.cellPaddingPx}px</span>
                  </div>
                  <input type="range" min="3" max="16" value={invoiceStudio.cellPaddingPx} onChange={(e) => updateInvoiceStudio({ cellPaddingPx: Number(e.target.value) })} className="mt-2 w-full accent-[#637EE7]" />
                </div>
              </div>
            </div>

            {/* Images (Logo, Banner, Watermark, Stamp) */}
            <div className="kp-app-surface kp-app-surface-border space-y-3 border p-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold">
                <ImageIcon className="h-4 w-4 kp-icon-color" />
                <span>الصور والشعار والختم والعلامة المائية</span>
              </h3>

              {imageError && (
                <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  {imageError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Logo */}
                <div className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-bold">
                    <span>الشعار (اللوجو)</span>
                    <input type="checkbox" checked={inv.showLogo} onChange={(e) => updateInvoiceConfig({ showLogo: e.target.checked })} className="h-4 w-4 accent-[#637EE7]" />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع لوجو</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUploadImage(e.target.files?.[0], 'customLogoDataUrl', 'showLogo')} />
                    </label>
                    {invoiceStudio.customLogoDataUrl && (
                      <button type="button" onClick={() => updateInvoiceStudio({ customLogoDataUrl: '' })} aria-label="حذف اللوجو المخصص" className="rounded-lg border border-rose-200 p-1.5 text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-bold">حجم: {inv.logoSize}px</span>
                      <input type="range" min="40" max="120" value={inv.logoSize} onChange={(e) => updateInvoiceConfig({ logoSize: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold">دائرية: {invoiceStudio.logoRadiusPx}px</span>
                      <input type="range" min="0" max="60" value={invoiceStudio.logoRadiusPx} onChange={(e) => updateInvoiceStudio({ logoRadiusPx: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                    </div>
                  </div>
                </div>

                {/* Banner */}
                <div className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-bold">
                    <span>صورة بانر أعلى الفاتورة</span>
                    <input type="checkbox" checked={invoiceStudio.showBannerImage} onChange={(e) => updateInvoiceStudio({ showBannerImage: e.target.checked })} className="h-4 w-4 accent-[#637EE7]" />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع بانر</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUploadImage(e.target.files?.[0], 'bannerImageDataUrl', 'showBannerImage')} />
                    </label>
                    {invoiceStudio.bannerImageDataUrl && (
                      <button type="button" onClick={() => updateInvoiceStudio({ bannerImageDataUrl: '', showBannerImage: false })} aria-label="حذف البانر" className="rounded-lg border border-rose-200 p-1.5 text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold">ارتفاع البانر: {invoiceStudio.bannerHeightPx}px</span>
                    <input type="range" min="40" max="200" value={invoiceStudio.bannerHeightPx} onChange={(e) => updateInvoiceStudio({ bannerHeightPx: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                  </div>
                </div>

                {/* Watermark */}
                <div className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-bold">
                    <span>علامة مائية في الخلفية</span>
                    <input type="checkbox" checked={invoiceStudio.showWatermark} onChange={(e) => updateInvoiceStudio({ showWatermark: e.target.checked })} className="h-4 w-4 accent-[#637EE7]" />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع صورة</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUploadImage(e.target.files?.[0], 'watermarkDataUrl', 'showWatermark')} />
                    </label>
                    {invoiceStudio.watermarkDataUrl && (
                      <button type="button" onClick={() => updateInvoiceStudio({ watermarkDataUrl: '', showWatermark: false })} aria-label="حذف العلامة المائية" className="rounded-lg border border-rose-200 p-1.5 text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-bold">شفافية: {Math.round(invoiceStudio.watermarkOpacity * 100)}%</span>
                      <input type="range" min="0.04" max="0.45" step="0.02" value={invoiceStudio.watermarkOpacity} onChange={(e) => updateInvoiceStudio({ watermarkOpacity: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold">حجم: {invoiceStudio.watermarkSizePct}%</span>
                      <input type="range" min="25" max="95" value={invoiceStudio.watermarkSizePct} onChange={(e) => updateInvoiceStudio({ watermarkSizePct: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                    </div>
                  </div>
                </div>

                {/* Stamp / Signature Image */}
                <div className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-bold">
                    <span>صورة ختم / توقيع</span>
                    <input type="checkbox" checked={invoiceStudio.showStampImage} onChange={(e) => updateInvoiceStudio({ showStampImage: e.target.checked })} className="h-4 w-4 accent-[#637EE7]" />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع ختم</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUploadImage(e.target.files?.[0], 'stampImageDataUrl', 'showStampImage')} />
                    </label>
                    {invoiceStudio.stampImageDataUrl && (
                      <button type="button" onClick={() => updateInvoiceStudio({ stampImageDataUrl: '', showStampImage: false })} aria-label="حذف الختم" className="rounded-lg border border-rose-200 p-1.5 text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-bold">حجم: {invoiceStudio.stampSizePx}px</span>
                      <input type="range" min="44" max="160" value={invoiceStudio.stampSizePx} onChange={(e) => updateInvoiceStudio({ stampSizePx: Number(e.target.value) })} className="w-full accent-[#637EE7]" />
                    </div>
                    <select
                      value={invoiceStudio.stampPosition}
                      onChange={(e) => updateInvoiceStudio({ stampPosition: e.target.value as 'right' | 'center' | 'left' })}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold dark:border-slate-600 dark:bg-slate-800"
                    >
                      <option value="right">يمين</option>
                      <option value="center">وسط</option>
                      <option value="left">يسار</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Texts & Header/Customer Placement */}
            <div className="kp-app-surface kp-app-surface-border space-y-3 border p-4">
              <h3 className="text-sm font-extrabold">النصوص ومواضع الترويسة والعميل</h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input type="text" value={inv.shopTitle} onChange={(e) => updateInvoiceConfig({ shopTitle: e.target.value })} placeholder="اسم المطبعة" className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={invoiceStudio.invoiceTitle} onChange={(e) => updateInvoiceStudio({ invoiceTitle: e.target.value })} placeholder="عنوان الفاتورة" className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={inv.shopPhone} onChange={(e) => updateInvoiceConfig({ shopPhone: e.target.value })} placeholder="هاتف المطبعة" className="kp-tabular rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={inv.shopAddress} onChange={(e) => updateInvoiceConfig({ shopAddress: e.target.value })} placeholder="عنوان المطبعة" className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={inv.shopSubtitle} onChange={(e) => updateInvoiceConfig({ shopSubtitle: e.target.value })} placeholder="وصف / نشاط المطبعة" className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={inv.footerNote} onChange={(e) => updateInvoiceConfig({ footerNote: e.target.value })} placeholder="نص تذييل الفاتورة" className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <span className="mb-1 block text-[11px] font-bold">موضع اللوجو</span>
                  <select value={inv.logoPosition} onChange={(e) => updateInvoiceConfig({ logoPosition: e.target.value as 'right' | 'center' | 'left' })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value="right">يمين</option>
                    <option value="center">وسط</option>
                    <option value="left">يسار</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold">موضع الرقم والتاريخ</span>
                  <select value={invoiceStudio.metaPosition} onChange={(e) => updateInvoiceStudio({ metaPosition: e.target.value as 'left' | 'right' | 'bottom' })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value="left">يسار</option>
                    <option value="right">يمين</option>
                    <option value="bottom">أسفل الترويسة</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold">أعمدة العميل</span>
                  <select value={invoiceStudio.customerColumns} onChange={(e) => updateInvoiceStudio({ customerColumns: Number(e.target.value) as 2 | 3 | 4 })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value={2}>عمودان</option>
                    <option value={3}>3 أعمدة</option>
                    <option value={4}>4 أعمدة</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold">محاذاة التذييل</span>
                  <select value={invoiceStudio.footerTextAlign} onChange={(e) => updateInvoiceStudio({ footerTextAlign: e.target.value as 'right' | 'center' | 'left' })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value="right">يمين</option>
                    <option value="center">وسط</option>
                    <option value="left">يسار</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold sm:grid-cols-4">
                {(
                  [
                    ['showInvoiceIcons', 'أيقونات الفاتورة', 'studio'],
                    ['showSeller', 'البائع', 'inv'],
                    ['showCustomerPhone', 'رقم العميل', 'inv'],
                    ['showCustomerAddress', 'عنوان العميل', 'inv'],
                    ['showCustomerType', 'نوع العميل', 'studio'],
                    ['showDeliveryInfo', 'بيانات التوصيل', 'studio'],
                    ['showItemIndex', 'رقم الصنف #', 'studio'],
                    ['showItemSize', 'عمود المقاس', 'studio'],
                    ['tableStripeEnabled', 'تلوين الصفوف', 'studio'],
                    ['showNotes', 'الملاحظات', 'inv'],
                    ['showSignature', 'التوقيع والختم', 'inv'],
                    ['showFooterNote', 'نص التذييل', 'studio'],
                  ] as const
                ).map(([key, label, source]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={
                        source === 'inv'
                          ? Boolean(inv[key as keyof typeof inv])
                          : Boolean(invoiceStudio[key as keyof typeof invoiceStudio])
                      }
                      onChange={(e) =>
                        source === 'inv'
                          ? updateInvoiceConfig({ [key]: e.target.checked })
                          : updateInvoiceStudio({ [key]: e.target.checked })
                      }
                      className="h-3.5 w-3.5 accent-[#637EE7]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Per-Field & Per-Icon Colors */}
            <div className="kp-app-surface kp-app-surface-border space-y-3 border p-4">
              <h3 className="text-sm font-extrabold">ألوان كل حقل وعنصر وأيقونة</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <ColorField label="خلفية الورقة" value={inv.pageBgColor} onChange={(v) => updateInvoiceConfig({ pageBgColor: v })} />
                <ColorField label="خلفية الترويسة" value={inv.headerBg} onChange={(v) => updateInvoiceConfig({ headerBg: v })} />
                <ColorField label="نص الترويسة" value={inv.headerTextColor} onChange={(v) => updateInvoiceConfig({ headerTextColor: v })} />
                <ColorField label="أيقونة الترويسة" value={invoiceStudio.headerIconColor} onChange={(v) => updateInvoiceStudio({ headerIconColor: v })} />
                <ColorField label="حد الترويسة" value={invoiceStudio.headerBorderColor} fallback="#cbd5e1" allowClear onChange={(v) => updateInvoiceStudio({ headerBorderColor: v })} />
                <ColorField label="خلفية العميل" value={invoiceStudio.customerBg} onChange={(v) => updateInvoiceStudio({ customerBg: v })} />
                <ColorField label="حد العميل" value={invoiceStudio.customerBorderColor} onChange={(v) => updateInvoiceStudio({ customerBorderColor: v })} />
                <ColorField label="عنوان حقول العميل" value={invoiceStudio.customerLabelColor} onChange={(v) => updateInvoiceStudio({ customerLabelColor: v })} />
                <ColorField label="نص بيانات العميل" value={invoiceStudio.customerValueColor} onChange={(v) => updateInvoiceStudio({ customerValueColor: v })} />
                <ColorField label="أيقونات العميل" value={invoiceStudio.customerIconColor} onChange={(v) => updateInvoiceStudio({ customerIconColor: v })} />
                <ColorField label="رأس الجدول" value={inv.tableHeaderBg} onChange={(v) => updateInvoiceConfig({ tableHeaderBg: v })} />
                <ColorField label="نص رأس الجدول" value={invoiceStudio.tableHeaderTextColor} onChange={(v) => updateInvoiceStudio({ tableHeaderTextColor: v })} />
                <ColorField label="حدود الجدول" value={inv.tableBorderColor} onChange={(v) => updateInvoiceConfig({ tableBorderColor: v })} />
                <ColorField label="لون الصف المتبادل" value={invoiceStudio.tableStripeBg} onChange={(v) => updateInvoiceStudio({ tableStripeBg: v })} />
                <ColorField label="نص الأصناف" value={inv.bodyTextColor} onChange={(v) => updateInvoiceConfig({ bodyTextColor: v })} />
                <ColorField label="خلفية التذييل" value={invoiceStudio.footerBg} fallback="#f8fafc" allowClear onChange={(v) => updateInvoiceStudio({ footerBg: v })} />
                <ColorField label="نص التذييل" value={invoiceStudio.footerTextColor} onChange={(v) => updateInvoiceStudio({ footerTextColor: v })} />
                <ColorField label="خط التذييل" value={invoiceStudio.footerBorderColor} onChange={(v) => updateInvoiceStudio({ footerBorderColor: v })} />
              </div>
            </div>

            {/* Totals, Paid, Remaining Designer */}
            <div className="kp-app-surface kp-app-surface-border space-y-3 border p-4">
              <h3 className="text-sm font-extrabold">تصميم ومكان وألوان الإجمالي والمدفوع والمتبقي</h3>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div>
                  <span className="mb-1 block text-[11px] font-bold">موضع الجدول</span>
                  <select value={invoiceStudio.totalsPosition} onChange={(e) => updateInvoiceStudio({ totalsPosition: e.target.value as 'left' | 'right' | 'full' })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value="left">يسار</option>
                    <option value="right">يمين</option>
                    <option value="full">بعرض كامل</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold">شكل الصندوق</span>
                  <select value={invoiceStudio.totalsStyle} onChange={(e) => updateInvoiceStudio({ totalsStyle: e.target.value as 'card' | 'table' | 'compact' })} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800">
                    <option value="card">بطاقة حديثة</option>
                    <option value="table">جدول بحدود</option>
                    <option value="compact">مضغوط</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>حجم خط الإجمالي</span>
                    <span className="kp-tabular">{invoiceStudio.totalFontSizePx}px</span>
                  </div>
                  <input type="range" min="11" max="22" value={invoiceStudio.totalFontSizePx} onChange={(e) => updateInvoiceStudio({ totalFontSizePx: Number(e.target.value) })} className="mt-2 w-full accent-[#637EE7]" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input type="text" value={invoiceStudio.totalLabel} onChange={(e) => updateInvoiceStudio({ totalLabel: e.target.value })} placeholder="عنوان الإجمالي" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={invoiceStudio.paidLabel} onChange={(e) => updateInvoiceStudio({ paidLabel: e.target.value })} placeholder="عنوان المدفوع" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <input type="text" value={invoiceStudio.remainingLabel} onChange={(e) => updateInvoiceStudio({ remainingLabel: e.target.value })} placeholder="عنوان المتبقي" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <ColorField label="خلفية الصندوق" value={invoiceStudio.totalsBoxBg} onChange={(v) => updateInvoiceStudio({ totalsBoxBg: v })} />
                <ColorField label="حدود الصندوق" value={invoiceStudio.totalsBoxBorderColor} onChange={(v) => updateInvoiceStudio({ totalsBoxBorderColor: v })} />
                <ColorField label="خلفية الإجمالي" value={inv.accentColor} onChange={(v) => updateInvoiceConfig({ accentColor: v })} />
                <ColorField label="نص الإجمالي" value={invoiceStudio.totalTextColor} onChange={(v) => updateInvoiceStudio({ totalTextColor: v })} />
                <ColorField label="خلفية المدفوع" value={invoiceStudio.paidBgColor} fallback="#ecfdf5" allowClear onChange={(v) => updateInvoiceStudio({ paidBgColor: v })} />
                <ColorField label="نص المدفوع" value={invoiceStudio.paidTextColor} onChange={(v) => updateInvoiceStudio({ paidTextColor: v })} />
                <ColorField label="خلفية المتبقي" value={invoiceStudio.remainingBgColor} fallback="#fef2f2" allowClear onChange={(v) => updateInvoiceStudio({ remainingBgColor: v })} />
                <ColorField label="نص المتبقي" value={invoiceStudio.remainingTextColor} onChange={(v) => updateInvoiceStudio({ remainingTextColor: v })} />
                <ColorField label="لون الخصم" value={invoiceStudio.discountTextColor} onChange={(v) => updateInvoiceStudio({ discountTextColor: v })} />
              </div>

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-bold">ترتيب صفوف الإجمالي والمدفوع</span>
                  <ReorderList
                    items={invoiceStudio.totalsRowOrder}
                    labels={TOTALS_ROW_LABELS}
                    onMove={(idx, dir) =>
                      updateInvoiceStudio({ totalsRowOrder: moveItem(invoiceStudio.totalsRowOrder, idx, dir) })
                    }
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-bold">ترتيب أقسام الفاتورة</span>
                  <ReorderList
                    items={inv.sectionOrder}
                    labels={SECTION_LABELS}
                    onMove={(idx, dir) =>
                      updateInvoiceConfig({ sectionOrder: moveItem(inv.sectionOrder, idx, dir) })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Live Invoice Preview */}
          <div className="xl:col-span-6">
            <div className="sticky top-20">
              <div className="mb-2 flex items-center justify-between text-xs font-bold opacity-75">
                <span>
                  معاينة مباشرة ({PAPER_SIZES[invoiceStudio.paperSize]?.label} ·{' '}
                  {invoiceStudio.orientation === 'landscape' ? 'عرضي' : 'طولي'})
                </span>
              </div>
              <div className="overflow-x-auto pb-4">
                <InvoicePrintable
                  config={inv}
                  studio={invoiceStudio}
                  invoiceNumber="KP-1050"
                  dateStr={todayStr}
                  timeStr="14:30"
                  customerName="عميل تجريبي - شركة النور"
                  customerPhone="01012345678"
                  customerAddress="وسط البلد - شارع النصر"
                  customerType="wholesale"
                  sellerName="كريم"
                  hasDelivery
                  deliveryZoneName="وسط البلد"
                  deliveryFee={30}
                  courierName="سعيد فتحي"
                  courierPhone="01044556677"
                  items={[
                    {
                      id: 'demo-1',
                      name: 'تابلوه خشب MDF مطبوع',
                      size: '50×70 سم',
                      unitPrice: 240,
                      quantity: 2,
                      total: 480,
                    },
                    {
                      id: 'demo-2',
                      name: 'طباعة ورق كوشيه A3 ألوان',
                      size: 'A3',
                      unitPrice: 15,
                      quantity: 20,
                      total: 300,
                    },
                  ]}
                  subtotal={780}
                  discount={30}
                  total={780}
                  paid={500}
                  remaining={280}
                  notes="معاينة حية لتعديل الألوان ومقاس الورق والصور وترتيب الأقسام."
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALARMS & PHONE PUSH DIAGNOSTICS */}
      {tab === 'alerts' && (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="kp-app-surface kp-app-surface-border flex flex-wrap items-center justify-between gap-3 border p-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={theme.soundAlerts}
                  onChange={(e) => updateTheme({ soundAlerts: e.target.checked })}
                  className="h-4 w-4 accent-[#637EE7]"
                />
                <span>صوت تنبيه عالي</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={theme.browserAlerts}
                  onChange={async (e) => {
                    if (e.target.checked) {
                      await requestNotificationPermission();
                    }
                    updateTheme({ browserAlerts: e.target.checked });
                  }}
                  className="h-4 w-4 accent-[#637EE7]"
                />
                <span>إشعارات المتصفح</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => (isAlarmRinging ? stopAlarm() : void testContinuousAlarm())}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
                isAlarmRinging
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-slate-900 hover:opacity-90 dark:bg-slate-100 dark:text-slate-900'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>{isAlarmRinging ? 'إيقاف الرنين الآن' : 'تجربة الرنين المستمر'}</span>
            </button>
          </div>

          <PushNotificationSetupPanel />
        </div>
      )}
    </div>
  );
};
