import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InvoiceSectionId } from '../../types';
import { requestNotificationPermission } from '../../utils/notifications';
import { InvoicePrintable } from './InvoicePrintable';

const SECTION_LABELS: Record<InvoiceSectionId, string> = {
  header: 'ترويسة المطبعة واللوجو',
  customer: 'بيانات العميل والبائع',
  items: 'جدول الأصناف والكميات',
  totals: 'الإجمالي والسداد والملاحظات',
  footer: 'التوقيع والختم والتذييل',
};

const PRESET_ACCENTS = [
  { label: 'أزرق كريم', hex: '#637EE7' },
  { label: 'نيلي عميق', hex: '#3730A3' },
  { label: 'أخضر زمردي', hex: '#059669' },
  { label: 'رمادي فحمي', hex: '#1E293B' },
  { label: 'عنابي دافئ', hex: '#9F1239' },
  { label: 'كهرماني', hex: '#D97706' },
];

export const AppearanceView: React.FC = () => {
  const {
    theme,
    updateTheme,
    updateInvoiceConfig,
    toggleDarkMode,
    resetTheme,
    alarmSettings,
    updateAlarmSettings,
    isAlarmRinging,
    stopAlarm,
    testContinuousAlarm,
    todayStr,
  } = useApp();

  const inv = theme.invoiceConfig;

  const moveSection = (idx: number, direction: -1 | 1) => {
    const nextOrder = [...inv.sectionOrder];
    const target = idx + direction;
    if (target < 0 || target >= nextOrder.length) return;
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    updateInvoiceConfig({ sectionOrder: nextOrder });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            تحديد المظهر وتصميم الفاتورة
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تحكم كامل في ألوان البرنامج، الوضع الداكن، موضع القائمة والنصوص، وترتيب وشكل الفاتورة.
          </p>
        </div>

        <button
          type="button"
          onClick={resetTheme}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>استعادة الافتراضي</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-4 xl:col-span-6">
          {/* App Appearance Controls */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-5 space-y-4 dark:border-slate-800">
            <h3 className="text-sm font-extrabold">مظهر البرنامج بالكامل</h3>

            {/* Dark / Light */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">الوضع (دارك / فاتح)</span>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold dark:border-slate-700"
              >
                {theme.darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
                <span>{theme.darkMode ? 'الوضع الداكن مفعل' : 'الوضع الفاتح مفعل'}</span>
              </button>
            </div>

            {/* Accent Presets */}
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

            {/* Custom Color Pickers */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { key: 'accentColor', label: 'اللون الأساسي' },
                { key: 'iconColor', label: 'لون الأيقونات' },
                { key: 'bgColor', label: 'خلفية البرنامج' },
                { key: 'surfaceColor', label: 'خلفية الكروت' },
                { key: 'textColor', label: 'لون النصوص' },
                { key: 'sidebarColor', label: 'خلفية الشريط الجانبي' },
              ].map(({ key, label }) => (
                <label key={key} className="block space-y-1 text-xs font-semibold">
                  <span>{label}</span>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1.5 dark:border-slate-700">
                    <input
                      type="color"
                      value={theme[key as keyof typeof theme] as string}
                      onChange={(e) => updateTheme({ [key]: e.target.value })}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span dir="ltr" className="kp-tabular text-[11px] opacity-70">
                      {theme[key as keyof typeof theme] as string}
                    </span>
                  </div>
                </label>
              ))}
            </div>

            {/* Sidebar Position & Text Alignment */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs font-bold">موضع الشريط الجانبي</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => updateTheme({ sidebarPosition: 'right' })}
                    className={`rounded-lg py-1.5 text-xs font-bold ${
                      theme.sidebarPosition === 'right' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                    }`}
                  >
                    يمين
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTheme({ sidebarPosition: 'left' })}
                    className={`rounded-lg py-1.5 text-xs font-bold ${
                      theme.sidebarPosition === 'left' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                    }`}
                  >
                    يسار
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold">محاذاة الكلام والنصوص</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      ['right', 'يمين'],
                      ['center', 'وسط'],
                      ['left', 'يسار'],
                    ] as const
                  ).map(([align, label]) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => updateTheme({ textAlign: align })}
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        theme.textAlign === align ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Font Size & Icon Size Sliders */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>حجم الخط العام</span>
                  <span className="kp-tabular">{theme.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min="13"
                  max="19"
                  step="1"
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
                  step="1"
                  value={theme.iconSize || 18}
                  onChange={(e) => updateTheme({ iconSize: Number(e.target.value) })}
                  className="mt-1 w-full accent-[#637EE7]"
                />
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <BellRing className="h-[18px] w-[18px] kp-icon-color" />
                  <Sun className="h-[18px] w-[18px] kp-icon-color" />
                  <Moon className="h-[18px] w-[18px] kp-icon-color" />
                  <span>معاينة الحجم</span>
                </div>
              </div>
            </div>

            {/* Alert Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={theme.soundAlerts}
                    onChange={(e) => updateTheme({ soundAlerts: e.target.checked })}
                    className="h-4 w-4 accent-[#637EE7]"
                  />
                  <span>صوت تنبيه عالي</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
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
                  <span>إشعارات الجهاز</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alarmSettings.persistentAlarm}
                    onChange={(e) => updateAlarmSettings({ persistentAlarm: e.target.checked })}
                    className="h-4 w-4 accent-[#637EE7]"
                  />
                  <span>رنين واهتزاز متكرر حتى الإيقاف</span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => (isAlarmRinging ? stopAlarm() : void testContinuousAlarm())}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
                  isAlarmRinging
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-slate-900 hover:opacity-90 dark:bg-slate-100 dark:text-slate-900'
                }`}
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>{isAlarmRinging ? 'إيقاف الرنين الآن' : 'تجربة الرنين المستمر'}</span>
              </button>
            </div>
          </div>

          {/* Invoice Layout Customizer */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-5 space-y-4 dark:border-slate-800">
            <h3 className="text-sm font-extrabold">التحكم في شكل ومواضع عناصر الفاتورة</h3>

            {/* Shop Text */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">اسم المطبعة</label>
                <input
                  type="text"
                  value={inv.shopTitle}
                  onChange={(e) => updateInvoiceConfig({ shopTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">هاتف المطبعة</label>
                <input
                  type="text"
                  value={inv.shopPhone}
                  onChange={(e) => updateInvoiceConfig({ shopPhone: e.target.value })}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">وصف / نشاط المطبعة</label>
                <input
                  type="text"
                  value={inv.shopSubtitle}
                  onChange={(e) => updateInvoiceConfig({ shopSubtitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">عنوان المطبعة</label>
                <input
                  type="text"
                  value={inv.shopAddress}
                  onChange={(e) => updateInvoiceConfig({ shopAddress: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">نص تذييل الفاتورة</label>
                <input
                  type="text"
                  value={inv.footerNote}
                  onChange={(e) => updateInvoiceConfig({ footerNote: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            {/* Logo Placement & Size */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs font-bold">موضع اللوجو</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      ['right', 'يمين'],
                      ['center', 'وسط'],
                      ['left', 'يسار'],
                    ] as const
                  ).map(([pos, label]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => updateInvoiceConfig({ logoPosition: pos })}
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        inv.logoPosition === pos ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>حجم اللوجو</span>
                  <span className="kp-tabular">{inv.logoSize}px</span>
                </div>
                <input
                  type="range"
                  min="48"
                  max="120"
                  value={inv.logoSize}
                  onChange={(e) => updateInvoiceConfig({ logoSize: Number(e.target.value) })}
                  className="mt-2 w-full accent-[#637EE7]"
                />
              </div>
            </div>

            {/* Invoice Colors */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { key: 'headerBg', label: 'لون الترويسة' },
                { key: 'headerTextColor', label: 'نص الترويسة' },
                { key: 'accentColor', label: 'لون الإجمالي' },
                { key: 'tableHeaderBg', label: 'خلفية رأس الجدول' },
                { key: 'tableBorderColor', label: 'لون حدود الجدول' },
                { key: 'bodyTextColor', label: 'لون نص الفاتورة' },
              ].map(({ key, label }) => (
                <label key={key} className="block space-y-1 text-xs font-semibold">
                  <span>{label}</span>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1.5 dark:border-slate-700">
                    <input
                      type="color"
                      value={inv[key as keyof typeof inv] as string}
                      onChange={(e) => updateInvoiceConfig({ [key]: e.target.value })}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span dir="ltr" className="kp-tabular text-[10px] opacity-70">
                      {inv[key as keyof typeof inv] as string}
                    </span>
                  </div>
                </label>
              ))}
            </div>

            {/* Field Visibility Toggles */}
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold sm:grid-cols-3">
              {(
                [
                  ['showLogo', 'إظهار اللوجو'],
                  ['showSeller', 'إظهار البائع'],
                  ['showCustomerPhone', 'رقم العميل'],
                  ['showCustomerAddress', 'عنوان العميل'],
                  ['showNotes', 'الملاحظات'],
                  ['showSignature', 'التوقيع والختم'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(inv[key])}
                    onChange={(e) => updateInvoiceConfig({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-[#637EE7]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Reorder Invoice Sections */}
            <div>
              <span className="mb-2 block text-xs font-bold">ترتيب أماكن أقسام الفاتورة</span>
              <div className="space-y-1.5">
                {inv.sectionOrder.map((secId, idx) => (
                  <div
                    key={secId}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800/70"
                  >
                    <span>
                      {idx + 1}. {SECTION_LABELS[secId]}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        aria-label={`رفع ${SECTION_LABELS[secId]}`}
                        className="rounded-lg border border-slate-300 bg-white p-1 disabled:opacity-30 dark:border-slate-600 dark:bg-slate-900"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === inv.sectionOrder.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        aria-label={`خفض ${SECTION_LABELS[secId]}`}
                        className="rounded-lg border border-slate-300 bg-white p-1 disabled:opacity-30 dark:border-slate-600 dark:bg-slate-900"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Invoice Preview */}
        <div className="xl:col-span-6">
          <div className="sticky top-24">
            <div className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              معاينة مباشرة لتصميم الفاتورة (A4)
            </div>
            <InvoicePrintable
              config={inv}
              invoiceNumber="KP-1050"
              dateStr={todayStr}
              timeStr="14:30"
              customerName="عميل تجريبي - شركة النور"
              customerPhone="01012345678"
              customerAddress="وسط البلد - شارع النصر"
              customerType="wholesale"
              sellerName="كريم"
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
              total={750}
              paid={500}
              remaining={250}
              notes="معاينة حية لتعديل الألوان وموضع اللوجو وترتيب الأقسام."
            />
          </div>
        </div>
      </div>
    </div>
  );
};
