import type { NavSection } from '../types';

export type PaperSizeId =
  | 'A4'
  | 'A5'
  | 'A3'
  | 'B5'
  | 'Letter'
  | 'Legal'
  | 'Thermal80'
  | 'Thermal58';

export type PaperOrientation = 'portrait' | 'landscape';
export type TotalsRowId = 'subtotal' | 'discount' | 'delivery' | 'total' | 'paid' | 'remaining';
export type InvoiceFontFamily = 'Cairo' | 'Tajawal' | 'Almarai' | 'Tahoma' | 'system-ui';
export type NavPosition = 'right' | 'left' | 'top' | 'bottom';
export type DailyStatusPosition = 'sidebar-bottom' | 'sidebar-top' | 'footer-bar';
export type TopBarShortcutId = 'newInvoice' | 'expense' | 'attendance' | 'advance' | 'save';
export type AccountsSectionId = 'kpis' | 'addForm' | 'ledger';
export type AccountsKpiId = 'income' | 'expense' | 'net';

export interface PaperSizeSpec {
  id: PaperSizeId;
  label: string;
  widthMm: number;
  heightMm: number;
  cssSize: string;
  isThermal?: boolean;
}

export const PAPER_SIZES: Record<PaperSizeId, PaperSizeSpec> = {
  A4: { id: 'A4', label: 'A4 (210×297 مم)', widthMm: 210, heightMm: 297, cssSize: 'A4' },
  A5: { id: 'A5', label: 'A5 (148×210 مم)', widthMm: 148, heightMm: 210, cssSize: 'A5' },
  A3: { id: 'A3', label: 'A3 (297×420 مم)', widthMm: 297, heightMm: 420, cssSize: 'A3' },
  B5: { id: 'B5', label: 'B5 (176×250 مم)', widthMm: 176, heightMm: 250, cssSize: 'B5' },
  Letter: { id: 'Letter', label: 'Letter (216×279 مم)', widthMm: 215.9, heightMm: 279.4, cssSize: 'Letter' },
  Legal: { id: 'Legal', label: 'Legal (216×356 مم)', widthMm: 215.9, heightMm: 355.6, cssSize: 'Legal' },
  Thermal80: { id: 'Thermal80', label: 'حراري 80 مم (كاشير)', widthMm: 80, heightMm: 297, cssSize: '80mm 297mm', isThermal: true },
  Thermal58: { id: 'Thermal58', label: 'حراري 58 مم (صغير)', widthMm: 58, heightMm: 297, cssSize: '58mm 297mm', isThermal: true },
};

export const PAPER_SIZE_LIST: PaperSizeSpec[] = Object.values(PAPER_SIZES);

export interface InvoiceStudioConfig {
  // Paper & Print
  paperSize: PaperSizeId;
  orientation: PaperOrientation;
  marginMm: number;
  borderRadiusPx: number;
  cellPaddingPx: number;
  fontFamily: InvoiceFontFamily;

  // Header & Texts
  invoiceTitle: string;
  headerTextAlign: 'right' | 'center' | 'left';
  metaPosition: 'left' | 'right' | 'bottom';
  headerBorderColor: string;
  headerIconColor: string;

  // Images (optional custom data URLs kept locally)
  customLogoDataUrl: string;
  logoRadiusPx: number;
  showBannerImage: boolean;
  bannerImageDataUrl: string;
  bannerHeightPx: number;
  showWatermark: boolean;
  watermarkDataUrl: string;
  watermarkOpacity: number;
  watermarkSizePct: number;
  showStampImage: boolean;
  stampImageDataUrl: string;
  stampSizePx: number;
  stampPosition: 'right' | 'center' | 'left';

  // Customer Block
  customerBg: string;
  customerBorderColor: string;
  customerLabelColor: string;
  customerValueColor: string;
  customerIconColor: string;
  customerColumns: 2 | 3 | 4;
  customerTextAlign: 'right' | 'center' | 'left';
  showCustomerType: boolean;
  showDeliveryInfo: boolean;

  // Table & Icons
  showInvoiceIcons: boolean;
  tableHeaderTextColor: string;
  tableStripeEnabled: boolean;
  tableStripeBg: string;
  showItemIndex: boolean;
  showItemSize: boolean;

  // Totals, Paid, Remaining Designer
  totalsPosition: 'left' | 'right' | 'full';
  totalsStyle: 'card' | 'table' | 'compact';
  totalsBoxBg: string;
  totalsBoxBorderColor: string;
  totalTextColor: string;
  totalFontSizePx: number;
  paidBgColor: string;
  paidTextColor: string;
  remainingBgColor: string;
  remainingTextColor: string;
  discountTextColor: string;
  settledTextColor: string;
  totalLabel: string;
  paidLabel: string;
  remainingLabel: string;
  totalsRowOrder: TotalsRowId[];

  // Footer
  footerBg: string;
  footerTextColor: string;
  footerBorderColor: string;
  footerTextAlign: 'right' | 'center' | 'left';
  showFooterNote: boolean;
}

export interface AppLayoutConfig {
  navPosition: NavPosition;
  navOrder: NavSection[];
  showBrandHeader: boolean;
  showCloudSyncBox: boolean;
  showDailyStatusCard: boolean;
  dailyStatusPosition: DailyStatusPosition;

  // Top Bar
  topBarBg: string;
  topBarTextColor: string;
  topBarBorderColor: string;
  topBarDensity: 'compact' | 'normal' | 'spacious';
  showClock: boolean;
  showNewInvoiceShortcut: boolean;
  showExpenseShortcut: boolean;
  showAttendanceShortcut: boolean;
  showAdvanceShortcut: boolean;
  showSaveShortcut: boolean;
  showDarkModeToggle: boolean;
  showNotificationsButton: boolean;
  topBarShortcutOrder: TopBarShortcutId[];

  // App Colors & Surface
  borderColor: string;
  sidebarTextColor: string;
  statusBarBg: string;
  statusBarTextColor: string;
  successColor: string;
  dangerColor: string;
  warningColor: string;

  // Shape & Typography
  fontFamily: InvoiceFontFamily;
  cardRadiusPx: number;
  shadowStyle: 'none' | 'soft' | 'elevated';
  contentDensity: 'compact' | 'normal' | 'comfortable';
  maxWidthMode: 'narrow' | 'standard' | 'full';

  // Accounts Home Layout
  accountsSectionOrder: AccountsSectionId[];
  accountsKpiOrder: AccountsKpiId[];
  accountsKpiCols: 2 | 3;
}

export const INVOICE_STUDIO_STORAGE_KEY = 'kareem_print_invoice_studio_v1';
export const APP_LAYOUT_STORAGE_KEY = 'kareem_print_app_layout_v1';

export const DEFAULT_TOTALS_ROW_ORDER: TotalsRowId[] = [
  'subtotal',
  'discount',
  'delivery',
  'total',
  'paid',
  'remaining',
];

export const DEFAULT_NAV_ORDER: NavSection[] = [
  'accounts',
  'invoice',
  'invoices',
  'delivery',
  'products',
  'customers',
  'employees',
  'appearance',
];

export const DEFAULT_TOPBAR_SHORTCUT_ORDER: TopBarShortcutId[] = [
  'newInvoice',
  'expense',
  'attendance',
  'advance',
  'save',
];

export const DEFAULT_ACCOUNTS_SECTION_ORDER: AccountsSectionId[] = [
  'kpis',
  'addForm',
  'ledger',
];

export const DEFAULT_ACCOUNTS_KPI_ORDER: AccountsKpiId[] = [
  'income',
  'expense',
  'net',
];

export const DEFAULT_INVOICE_STUDIO: InvoiceStudioConfig = {
  paperSize: 'A4',
  orientation: 'portrait',
  marginMm: 6,
  borderRadiusPx: 12,
  cellPaddingPx: 9,
  fontFamily: 'Cairo',

  invoiceTitle: 'فاتورة مبيعات',
  headerTextAlign: 'right',
  metaPosition: 'left',
  headerBorderColor: 'transparent',
  headerIconColor: '#FFFFFF',

  customLogoDataUrl: '',
  logoRadiusPx: 12,
  showBannerImage: false,
  bannerImageDataUrl: '',
  bannerHeightPx: 90,
  showWatermark: false,
  watermarkDataUrl: '',
  watermarkOpacity: 0.1,
  watermarkSizePct: 55,
  showStampImage: false,
  stampImageDataUrl: '',
  stampSizePx: 90,
  stampPosition: 'center',

  customerBg: '#FFFFFF',
  customerBorderColor: '#CBD5E1',
  customerLabelColor: '#64748B',
  customerValueColor: '#0F172A',
  customerIconColor: '#637EE7',
  customerColumns: 4,
  customerTextAlign: 'right',
  showCustomerType: true,
  showDeliveryInfo: true,

  showInvoiceIcons: true,
  tableHeaderTextColor: '#0F172A',
  tableStripeEnabled: false,
  tableStripeBg: '#F8FAFC',
  showItemIndex: true,
  showItemSize: true,

  totalsPosition: 'left',
  totalsStyle: 'card',
  totalsBoxBg: '#FFFFFF',
  totalsBoxBorderColor: '#CBD5E1',
  totalTextColor: '#FFFFFF',
  totalFontSizePx: 14,
  paidBgColor: 'transparent',
  paidTextColor: '#047857',
  remainingBgColor: 'transparent',
  remainingTextColor: '#B91C1C',
  discountTextColor: '#BE123C',
  settledTextColor: '#047857',
  totalLabel: 'إجمالي الحساب',
  paidLabel: 'المدفوع',
  remainingLabel: 'المتبقي (مديونية)',
  totalsRowOrder: [...DEFAULT_TOTALS_ROW_ORDER],

  footerBg: 'transparent',
  footerTextColor: '#334155',
  footerBorderColor: '#CBD5E1',
  footerTextAlign: 'center',
  showFooterNote: true,
};

export const DEFAULT_APP_LAYOUT: AppLayoutConfig = {
  navPosition: 'right',
  navOrder: [...DEFAULT_NAV_ORDER],
  showBrandHeader: true,
  showCloudSyncBox: true,
  showDailyStatusCard: true,
  dailyStatusPosition: 'sidebar-bottom',

  topBarBg: '',
  topBarTextColor: '',
  topBarBorderColor: '',
  topBarDensity: 'normal',
  showClock: true,
  showNewInvoiceShortcut: true,
  showExpenseShortcut: true,
  showAttendanceShortcut: true,
  showAdvanceShortcut: true,
  showSaveShortcut: true,
  showDarkModeToggle: true,
  showNotificationsButton: true,
  topBarShortcutOrder: [...DEFAULT_TOPBAR_SHORTCUT_ORDER],

  borderColor: '',
  sidebarTextColor: '',
  statusBarBg: '',
  statusBarTextColor: '',
  successColor: '#047857',
  dangerColor: '#BE123C',
  warningColor: '#B45309',

  fontFamily: 'Cairo',
  cardRadiusPx: 16,
  shadowStyle: 'soft',
  contentDensity: 'normal',
  maxWidthMode: 'standard',

  accountsSectionOrder: [...DEFAULT_ACCOUNTS_SECTION_ORDER],
  accountsKpiOrder: [...DEFAULT_ACCOUNTS_KPI_ORDER],
  accountsKpiCols: 3,
};

const VALID_PAPER_SIZES = new Set<string>(Object.keys(PAPER_SIZES));
const VALID_FONTS = new Set<string>(['Cairo', 'Tajawal', 'Almarai', 'Tahoma', 'system-ui']);
const VALID_NAV_POS = new Set<string>(['right', 'left', 'top', 'bottom']);
const VALID_DAILY_POS = new Set<string>(['sidebar-bottom', 'sidebar-top', 'footer-bar']);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function dedupeOrder<T extends string>(candidate: unknown, allowed: readonly T[]): T[] {
  const allowedSet = new Set<string>(allowed);
  const out: T[] = [];
  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      if (typeof item === 'string' && allowedSet.has(item) && !out.includes(item as T)) {
        out.push(item as T);
      }
    }
  }
  for (const fallback of allowed) {
    if (!out.includes(fallback)) out.push(fallback);
  }
  return out;
}

function safeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (trimmed === '' || trimmed === 'transparent') return trimmed;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  return fallback;
}

function safeDataUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  if (val.startsWith('data:image/') && val.length < 1_500_000) return val;
  return '';
}

export function normalizeInvoiceStudioConfig(
  input?: Partial<InvoiceStudioConfig> | null
): InvoiceStudioConfig {
  const raw = input || {};
  const d = DEFAULT_INVOICE_STUDIO;
  return {
    paperSize:
      typeof raw.paperSize === 'string' && VALID_PAPER_SIZES.has(raw.paperSize)
        ? (raw.paperSize as PaperSizeId)
        : d.paperSize,
    orientation: raw.orientation === 'landscape' ? 'landscape' : 'portrait',
    marginMm: clampNum(raw.marginMm, 0, 20, d.marginMm),
    borderRadiusPx: clampNum(raw.borderRadiusPx, 0, 28, d.borderRadiusPx),
    cellPaddingPx: clampNum(raw.cellPaddingPx, 3, 18, d.cellPaddingPx),
    fontFamily:
      typeof raw.fontFamily === 'string' && VALID_FONTS.has(raw.fontFamily)
        ? (raw.fontFamily as InvoiceFontFamily)
        : d.fontFamily,

    invoiceTitle: typeof raw.invoiceTitle === 'string' ? raw.invoiceTitle.slice(0, 60) : d.invoiceTitle,
    headerTextAlign:
      raw.headerTextAlign === 'center' || raw.headerTextAlign === 'left' ? raw.headerTextAlign : 'right',
    metaPosition:
      raw.metaPosition === 'right' || raw.metaPosition === 'bottom' ? raw.metaPosition : 'left',
    headerBorderColor: safeColor(raw.headerBorderColor, d.headerBorderColor),
    headerIconColor: safeColor(raw.headerIconColor, d.headerIconColor),

    customLogoDataUrl: safeDataUrl(raw.customLogoDataUrl),
    logoRadiusPx: clampNum(raw.logoRadiusPx, 0, 60, d.logoRadiusPx),
    showBannerImage: Boolean(raw.showBannerImage),
    bannerImageDataUrl: safeDataUrl(raw.bannerImageDataUrl),
    bannerHeightPx: clampNum(raw.bannerHeightPx, 40, 220, d.bannerHeightPx),
    showWatermark: Boolean(raw.showWatermark),
    watermarkDataUrl: safeDataUrl(raw.watermarkDataUrl),
    watermarkOpacity: clampNum(raw.watermarkOpacity, 0.04, 0.45, d.watermarkOpacity),
    watermarkSizePct: clampNum(raw.watermarkSizePct, 25, 95, d.watermarkSizePct),
    showStampImage: Boolean(raw.showStampImage),
    stampImageDataUrl: safeDataUrl(raw.stampImageDataUrl),
    stampSizePx: clampNum(raw.stampSizePx, 44, 180, d.stampSizePx),
    stampPosition:
      raw.stampPosition === 'right' || raw.stampPosition === 'left' ? raw.stampPosition : 'center',

    customerBg: safeColor(raw.customerBg, d.customerBg),
    customerBorderColor: safeColor(raw.customerBorderColor, d.customerBorderColor),
    customerLabelColor: safeColor(raw.customerLabelColor, d.customerLabelColor),
    customerValueColor: safeColor(raw.customerValueColor, d.customerValueColor),
    customerIconColor: safeColor(raw.customerIconColor, d.customerIconColor),
    customerColumns: raw.customerColumns === 2 || raw.customerColumns === 3 ? raw.customerColumns : 4,
    customerTextAlign:
      raw.customerTextAlign === 'center' || raw.customerTextAlign === 'left' ? raw.customerTextAlign : 'right',
    showCustomerType: typeof raw.showCustomerType === 'boolean' ? raw.showCustomerType : d.showCustomerType,
    showDeliveryInfo: typeof raw.showDeliveryInfo === 'boolean' ? raw.showDeliveryInfo : d.showDeliveryInfo,

    showInvoiceIcons: typeof raw.showInvoiceIcons === 'boolean' ? raw.showInvoiceIcons : d.showInvoiceIcons,
    tableHeaderTextColor: safeColor(raw.tableHeaderTextColor, d.tableHeaderTextColor),
    tableStripeEnabled: Boolean(raw.tableStripeEnabled),
    tableStripeBg: safeColor(raw.tableStripeBg, d.tableStripeBg),
    showItemIndex: typeof raw.showItemIndex === 'boolean' ? raw.showItemIndex : d.showItemIndex,
    showItemSize: typeof raw.showItemSize === 'boolean' ? raw.showItemSize : d.showItemSize,

    totalsPosition:
      raw.totalsPosition === 'right' || raw.totalsPosition === 'full' ? raw.totalsPosition : 'left',
    totalsStyle:
      raw.totalsStyle === 'table' || raw.totalsStyle === 'compact' ? raw.totalsStyle : 'card',
    totalsBoxBg: safeColor(raw.totalsBoxBg, d.totalsBoxBg),
    totalsBoxBorderColor: safeColor(raw.totalsBoxBorderColor, d.totalsBoxBorderColor),
    totalTextColor: safeColor(raw.totalTextColor, d.totalTextColor),
    totalFontSizePx: clampNum(raw.totalFontSizePx, 11, 24, d.totalFontSizePx),
    paidBgColor: safeColor(raw.paidBgColor, d.paidBgColor),
    paidTextColor: safeColor(raw.paidTextColor, d.paidTextColor),
    remainingBgColor: safeColor(raw.remainingBgColor, d.remainingBgColor),
    remainingTextColor: safeColor(raw.remainingTextColor, d.remainingTextColor),
    discountTextColor: safeColor(raw.discountTextColor, d.discountTextColor),
    settledTextColor: safeColor(raw.settledTextColor, d.settledTextColor),
    totalLabel: typeof raw.totalLabel === 'string' ? raw.totalLabel.slice(0, 40) : d.totalLabel,
    paidLabel: typeof raw.paidLabel === 'string' ? raw.paidLabel.slice(0, 40) : d.paidLabel,
    remainingLabel: typeof raw.remainingLabel === 'string' ? raw.remainingLabel.slice(0, 40) : d.remainingLabel,
    totalsRowOrder: dedupeOrder(raw.totalsRowOrder, DEFAULT_TOTALS_ROW_ORDER),

    footerBg: safeColor(raw.footerBg, d.footerBg),
    footerTextColor: safeColor(raw.footerTextColor, d.footerTextColor),
    footerBorderColor: safeColor(raw.footerBorderColor, d.footerBorderColor),
    footerTextAlign:
      raw.footerTextAlign === 'right' || raw.footerTextAlign === 'left' ? raw.footerTextAlign : 'center',
    showFooterNote: typeof raw.showFooterNote === 'boolean' ? raw.showFooterNote : d.showFooterNote,
  };
}

export function normalizeAppLayoutConfig(
  input?: Partial<AppLayoutConfig> | null
): AppLayoutConfig {
  const raw = input || {};
  const d = DEFAULT_APP_LAYOUT;
  return {
    navPosition:
      typeof raw.navPosition === 'string' && VALID_NAV_POS.has(raw.navPosition)
        ? (raw.navPosition as NavPosition)
        : d.navPosition,
    navOrder: dedupeOrder(raw.navOrder, DEFAULT_NAV_ORDER),
    showBrandHeader: typeof raw.showBrandHeader === 'boolean' ? raw.showBrandHeader : d.showBrandHeader,
    showCloudSyncBox: typeof raw.showCloudSyncBox === 'boolean' ? raw.showCloudSyncBox : d.showCloudSyncBox,
    showDailyStatusCard:
      typeof raw.showDailyStatusCard === 'boolean' ? raw.showDailyStatusCard : d.showDailyStatusCard,
    dailyStatusPosition:
      typeof raw.dailyStatusPosition === 'string' && VALID_DAILY_POS.has(raw.dailyStatusPosition)
        ? (raw.dailyStatusPosition as DailyStatusPosition)
        : d.dailyStatusPosition,

    topBarBg: safeColor(raw.topBarBg, d.topBarBg),
    topBarTextColor: safeColor(raw.topBarTextColor, d.topBarTextColor),
    topBarBorderColor: safeColor(raw.topBarBorderColor, d.topBarBorderColor),
    topBarDensity:
      raw.topBarDensity === 'compact' || raw.topBarDensity === 'spacious' ? raw.topBarDensity : 'normal',
    showClock: typeof raw.showClock === 'boolean' ? raw.showClock : d.showClock,
    showNewInvoiceShortcut:
      typeof raw.showNewInvoiceShortcut === 'boolean' ? raw.showNewInvoiceShortcut : d.showNewInvoiceShortcut,
    showExpenseShortcut:
      typeof raw.showExpenseShortcut === 'boolean' ? raw.showExpenseShortcut : d.showExpenseShortcut,
    showAttendanceShortcut:
      typeof raw.showAttendanceShortcut === 'boolean' ? raw.showAttendanceShortcut : d.showAttendanceShortcut,
    showAdvanceShortcut:
      typeof raw.showAdvanceShortcut === 'boolean' ? raw.showAdvanceShortcut : d.showAdvanceShortcut,
    showSaveShortcut: typeof raw.showSaveShortcut === 'boolean' ? raw.showSaveShortcut : d.showSaveShortcut,
    showDarkModeToggle:
      typeof raw.showDarkModeToggle === 'boolean' ? raw.showDarkModeToggle : d.showDarkModeToggle,
    showNotificationsButton:
      typeof raw.showNotificationsButton === 'boolean'
        ? raw.showNotificationsButton
        : d.showNotificationsButton,
    topBarShortcutOrder: dedupeOrder(raw.topBarShortcutOrder, DEFAULT_TOPBAR_SHORTCUT_ORDER),

    borderColor: safeColor(raw.borderColor, d.borderColor),
    sidebarTextColor: safeColor(raw.sidebarTextColor, d.sidebarTextColor),
    statusBarBg: safeColor(raw.statusBarBg, d.statusBarBg),
    statusBarTextColor: safeColor(raw.statusBarTextColor, d.statusBarTextColor),
    successColor: safeColor(raw.successColor, d.successColor),
    dangerColor: safeColor(raw.dangerColor, d.dangerColor),
    warningColor: safeColor(raw.warningColor, d.warningColor),

    fontFamily:
      typeof raw.fontFamily === 'string' && VALID_FONTS.has(raw.fontFamily)
        ? (raw.fontFamily as InvoiceFontFamily)
        : d.fontFamily,
    cardRadiusPx: clampNum(raw.cardRadiusPx, 0, 28, d.cardRadiusPx),
    shadowStyle:
      raw.shadowStyle === 'none' || raw.shadowStyle === 'elevated' ? raw.shadowStyle : 'soft',
    contentDensity:
      raw.contentDensity === 'compact' || raw.contentDensity === 'comfortable'
        ? raw.contentDensity
        : 'normal',
    maxWidthMode:
      raw.maxWidthMode === 'narrow' || raw.maxWidthMode === 'full' ? raw.maxWidthMode : 'standard',

    accountsSectionOrder: dedupeOrder(raw.accountsSectionOrder, DEFAULT_ACCOUNTS_SECTION_ORDER),
    accountsKpiOrder: dedupeOrder(raw.accountsKpiOrder, DEFAULT_ACCOUNTS_KPI_ORDER),
    accountsKpiCols: raw.accountsKpiCols === 2 ? 2 : 3,
  };
}

export function loadInvoiceStudioConfig(): InvoiceStudioConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_INVOICE_STUDIO };
  try {
    const raw = window.localStorage.getItem(INVOICE_STUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INVOICE_STUDIO };
    return normalizeInvoiceStudioConfig(JSON.parse(raw) as Partial<InvoiceStudioConfig>);
  } catch {
    return { ...DEFAULT_INVOICE_STUDIO };
  }
}

export function saveInvoiceStudioConfig(cfg: InvoiceStudioConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      INVOICE_STUDIO_STORAGE_KEY,
      JSON.stringify(normalizeInvoiceStudioConfig(cfg))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAppLayoutConfig(): AppLayoutConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_APP_LAYOUT };
  try {
    const raw = window.localStorage.getItem(APP_LAYOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_LAYOUT };
    return normalizeAppLayoutConfig(JSON.parse(raw) as Partial<AppLayoutConfig>);
  } catch {
    return { ...DEFAULT_APP_LAYOUT };
  }
}

export function saveAppLayoutConfig(cfg: AppLayoutConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      APP_LAYOUT_STORAGE_KEY,
      JSON.stringify(normalizeAppLayoutConfig(cfg))
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Returns the effective width & height in mm accounting for orientation.
 */
export function getPaperDimensionsMm(
  paperSize: PaperSizeId,
  orientation: PaperOrientation
): { widthMm: number; heightMm: number; isThermal: boolean } {
  const spec = PAPER_SIZES[paperSize] || PAPER_SIZES.A4;
  if (spec.isThermal) {
    return { widthMm: spec.widthMm, heightMm: spec.heightMm, isThermal: true };
  }
  if (orientation === 'landscape') {
    return { widthMm: spec.heightMm, heightMm: spec.widthMm, isThermal: false };
  }
  return { widthMm: spec.widthMm, heightMm: spec.heightMm, isThermal: false };
}

/**
 * Generates dynamic @page CSS so browser print respects the user's selected
 * international paper size, orientation, and margins on a pure white sheet.
 */
export function buildDynamicPrintPageCss(studio: InvoiceStudioConfig): string {
  const spec = PAPER_SIZES[studio.paperSize] || PAPER_SIZES.A4;
  const dims = getPaperDimensionsMm(studio.paperSize, studio.orientation);
  const margin = Math.max(0, Math.min(20, Math.round(studio.marginMm)));
  const maxWidthMm = Math.max(40, Math.round((dims.widthMm - margin * 2) * 10) / 10);
  const sizeValue = spec.isThermal
    ? spec.cssSize
    : `${spec.cssSize} ${studio.orientation}`;

  return `
@page {
  size: ${sizeValue};
  margin: ${margin}mm;
  background: #ffffff;
}
@media print {
  #printable-invoice {
    max-width: ${maxWidthMm}mm !important;
  }
}
`.trim();
}

/**
 * Estimates maximum single-page printable pixel height for auto-fit zoom (~96 DPI).
 */
export function getMaxPrintableHeightPx(studio: InvoiceStudioConfig): number {
  const dims = getPaperDimensionsMm(studio.paperSize, studio.orientation);
  if (dims.isThermal) return 4000;
  const usableMm = Math.max(80, dims.heightMm - studio.marginMm * 2 - 4);
  return Math.round((usableMm / 25.4) * 96);
}

/**
 * Compresses an uploaded image file to a lightweight data URL for localStorage storage.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxDim = 600,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تعذر تحميل الصورة المختارة.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outType = file.type === 'image/png' || file.type === 'image/webp' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export interface InvoiceStudioPreset {
  id: string;
  label: string;
  studio: Partial<InvoiceStudioConfig>;
  colors: {
    headerBg: string;
    headerTextColor: string;
    accentColor: string;
    tableHeaderBg: string;
    tableBorderColor: string;
    bodyTextColor: string;
    pageBgColor: string;
  };
}

export const INVOICE_STUDIO_PRESETS: InvoiceStudioPreset[] = [
  {
    id: 'classic',
    label: 'كلاسيك كريم',
    studio: {
      paperSize: 'A4',
      orientation: 'portrait',
      borderRadiusPx: 12,
      tableStripeEnabled: false,
      totalsStyle: 'card',
      totalsPosition: 'left',
      customerBg: '#FFFFFF',
      customerBorderColor: '#CBD5E1',
      customerLabelColor: '#64748B',
      customerValueColor: '#0F172A',
      customerIconColor: '#637EE7',
      headerIconColor: '#FFFFFF',
      tableHeaderTextColor: '#0F172A',
      totalsBoxBg: '#FFFFFF',
      totalsBoxBorderColor: '#CBD5E1',
      totalTextColor: '#FFFFFF',
      paidBgColor: 'transparent',
      paidTextColor: '#047857',
      remainingBgColor: 'transparent',
      remainingTextColor: '#B91C1C',
    },
    colors: {
      headerBg: '#637EE7',
      headerTextColor: '#FFFFFF',
      accentColor: '#637EE7',
      tableHeaderBg: '#EEF2FF',
      tableBorderColor: '#CBD5E1',
      bodyTextColor: '#0F172A',
      pageBgColor: '#FFFFFF',
    },
  },
  {
    id: 'executive',
    label: 'فاخر رسمي',
    studio: {
      paperSize: 'A4',
      orientation: 'portrait',
      borderRadiusPx: 6,
      tableStripeEnabled: true,
      tableStripeBg: '#F8FAFC',
      totalsStyle: 'table',
      totalsPosition: 'left',
      customerBg: '#F8FAFC',
      customerBorderColor: '#94A3B8',
      customerLabelColor: '#475569',
      customerValueColor: '#0F172A',
      customerIconColor: '#1E293B',
      headerIconColor: '#F59E0B',
      tableHeaderTextColor: '#FFFFFF',
      totalsBoxBg: '#F8FAFC',
      totalsBoxBorderColor: '#334155',
      totalTextColor: '#FFFFFF',
      paidBgColor: '#ECFDF5',
      paidTextColor: '#065F46',
      remainingBgColor: '#FEF2F2',
      remainingTextColor: '#991B1B',
    },
    colors: {
      headerBg: '#0F172A',
      headerTextColor: '#FFFFFF',
      accentColor: '#1E293B',
      tableHeaderBg: '#1E293B',
      tableBorderColor: '#CBD5E1',
      bodyTextColor: '#0F172A',
      pageBgColor: '#FFFFFF',
    },
  },
  {
    id: 'emerald',
    label: 'زمردي تجاري',
    studio: {
      paperSize: 'A5',
      orientation: 'portrait',
      borderRadiusPx: 14,
      tableStripeEnabled: true,
      tableStripeBg: '#F0FDF4',
      totalsStyle: 'card',
      totalsPosition: 'full',
      customerBg: '#F0FDF4',
      customerBorderColor: '#86EFAC',
      customerLabelColor: '#166534',
      customerValueColor: '#0F172A',
      customerIconColor: '#059669',
      headerIconColor: '#FFFFFF',
      tableHeaderTextColor: '#064E3B',
      totalsBoxBg: '#FFFFFF',
      totalsBoxBorderColor: '#6EE7B7',
      totalTextColor: '#FFFFFF',
      paidBgColor: '#DCFCE7',
      paidTextColor: '#166534',
      remainingBgColor: '#FEE2E2',
      remainingTextColor: '#991B1B',
    },
    colors: {
      headerBg: '#059669',
      headerTextColor: '#FFFFFF',
      accentColor: '#047857',
      tableHeaderBg: '#D1FAE5',
      tableBorderColor: '#A7F3D0',
      bodyTextColor: '#0F172A',
      pageBgColor: '#FFFFFF',
    },
  },
  {
    id: 'thermal',
    label: 'كاشير 80 مم',
    studio: {
      paperSize: 'Thermal80',
      orientation: 'portrait',
      marginMm: 2,
      borderRadiusPx: 4,
      cellPaddingPx: 4,
      headerTextAlign: 'center',
      metaPosition: 'bottom',
      customerColumns: 2,
      customerTextAlign: 'center',
      totalsPosition: 'full',
      totalsStyle: 'compact',
      tableStripeEnabled: false,
      showInvoiceIcons: false,
      showItemIndex: false,
      customerBg: '#FFFFFF',
      customerBorderColor: '#0F172A',
      customerLabelColor: '#334155',
      customerValueColor: '#0F172A',
      totalsBoxBg: '#FFFFFF',
      totalsBoxBorderColor: '#0F172A',
      tableHeaderTextColor: '#0F172A',
      totalTextColor: '#FFFFFF',
      paidBgColor: 'transparent',
      paidTextColor: '#0F172A',
      remainingBgColor: 'transparent',
      remainingTextColor: '#0F172A',
    },
    colors: {
      headerBg: '#FFFFFF',
      headerTextColor: '#0F172A',
      accentColor: '#0F172A',
      tableHeaderBg: '#F1F5F9',
      tableBorderColor: '#334155',
      bodyTextColor: '#0F172A',
      pageBgColor: '#FFFFFF',
    },
  },
];
