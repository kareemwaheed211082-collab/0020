import type {
  AttendanceRecord,
  Courier,
  Customer,
  CustomerType,
  Employee,
  Invoice,
  InvoiceItem,
  NumberedCustomer,
  Product,
  SalaryAdvance,
  Transaction,
} from '../types';

export const ATTENDANCE_PASSWORD_HASH =
  '665c7569461d56f24200cfa770bf4c6b5a6782bdb02db9f63d1f866fed5a66d8';

export const LATE_PENALTY_THRESHOLD_MINUTES = 120; // 2 hours = half day deduction
export const DAYS_PER_PAY_MONTH = 30;
export const PAYDAY_OF_MONTH = 5;

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isFriday(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  return dt.getDay() === 5;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getCurrentTimeHHMM(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function calculateShiftHours(shiftStart: string, shiftEnd: string): number {
  const start = parseTimeToMinutes(shiftStart);
  let end = parseTimeToMinutes(shiftEnd);
  if (end <= start) {
    end += 24 * 60;
  }
  const diffHours = (end - start) / 60;
  return diffHours > 0 ? Math.round(diffHours * 100) / 100 : 8;
}

export function calculateEmployeeRates(
  monthlySalary: number,
  workHoursPerDay: number
): { dailyRate: number; hourlyRate: number } {
  const safeSalary = Math.max(0, Number(monthlySalary) || 0);
  const safeHours = Math.max(1, Number(workHoursPerDay) || 8);
  const dailyRate = Math.round((safeSalary / DAYS_PER_PAY_MONTH) * 100) / 100;
  const hourlyRate = Math.round((dailyRate / safeHours) * 100) / 100;
  return { dailyRate, hourlyRate };
}

export function calculateLateMinutes(shiftStart: string, checkIn: string): number {
  if (!checkIn || !shiftStart) return 0;
  const startMins = parseTimeToMinutes(shiftStart);
  const inMins = parseTimeToMinutes(checkIn);
  return Math.max(0, inMins - startMins);
}

export function isHalfDayPenalty(lateMinutes: number): boolean {
  return lateMinutes >= LATE_PENALTY_THRESHOLD_MINUTES;
}

export interface EmployeePayrollSummary {
  dailyRate: number;
  hourlyRate: number;
  penaltyHalfDays: number;
  penaltyAmount: number;
  absentAmount: number;
  advancesTotal: number;
  netSalary: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
}

export function calculateEmployeePayroll(
  employee: Employee,
  attendance: AttendanceRecord[],
  advances: SalaryAdvance[],
  monthKey: string
): EmployeePayrollSummary {
  const { dailyRate, hourlyRate } = calculateEmployeeRates(
    employee.monthlySalary,
    employee.workHoursPerDay
  );

  // Exclude Fridays completely (official weekly holiday)
  const monthAttendance = attendance.filter(
    (a) =>
      a.employeeId === employee.id &&
      a.dateStr.startsWith(monthKey) &&
      !isFriday(a.dateStr)
  );

  let penaltyHalfDays = 0;
  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;

  for (const rec of monthAttendance) {
    if (rec.status === 'absent') {
      absentDays += 1;
    } else if (rec.status === 'late') {
      lateDays += 1;
      presentDays += 1;
    } else {
      presentDays += 1;
    }
    if (rec.halfDayPenalty && rec.status !== 'absent') {
      penaltyHalfDays += 1;
    }
  }

  const penaltyAmount = Math.round(penaltyHalfDays * (dailyRate / 2) * 100) / 100;
  const absentAmount = Math.round(absentDays * dailyRate * 100) / 100;

  const advancesTotal = Math.round(
    advances
      .filter((adv) => adv.employeeId === employee.id && adv.monthKey === monthKey)
      .reduce((sum, adv) => sum + (Number(adv.amount) || 0), 0) * 100
  ) / 100;

  const netSalary = Math.max(
    0,
    Math.round((employee.monthlySalary - penaltyAmount - absentAmount - advancesTotal) * 100) / 100
  );

  return {
    dailyRate,
    hourlyRate,
    penaltyHalfDays,
    penaltyAmount,
    absentAmount,
    advancesTotal,
    netSalary,
    presentDays,
    lateDays,
    absentDays,
  };
}

export interface PaydayInfo {
  dateStr: string;
  formattedDate: string;
  daysRemaining: number;
  isPaydayToday: boolean;
}

export function getNextPaydayInfo(now: Date = new Date()): PaydayInfo {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let payday = new Date(today.getFullYear(), today.getMonth(), PAYDAY_OF_MONTH);
  if (today.getDate() > PAYDAY_OF_MONTH) {
    payday = new Date(today.getFullYear(), today.getMonth() + 1, PAYDAY_OF_MONTH);
  }
  const diffMs = payday.getTime() - today.getTime();
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const formattedDate = payday.toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return {
    dateStr: getLocalDateStr(payday),
    formattedDate,
    daysRemaining,
    isPaydayToday: daysRemaining === 0,
  };
}

export function sortAndNumberCustomers(customers: Customer[]): NumberedCustomer[] {
  const sorted = [...customers].sort((a, b) =>
    a.name.trim().localeCompare(b.name.trim(), 'ar', { sensitivity: 'base' })
  );
  return sorted.map((c, idx) => ({ ...c, orderNumber: idx + 1 }));
}

export function computeProductUnitPrice(
  product: Product,
  customerType: CustomerType,
  widthCm?: number,
  heightCm?: number
): number {
  const basePrice =
    customerType === 'wholesale' ? product.wholesalePrice : product.retailPrice;

  if (product.unitType === 'cm' && widthCm && heightCm && widthCm > 0 && heightCm > 0) {
    // Base price is per square meter (100 x 100 cm) if user edits size relative to default
    const defaultW = product.widthCm || 0;
    const defaultH = product.heightCm || 0;
    if (defaultW > 0 && defaultH > 0) {
      const ratio = (widthCm * heightCm) / (defaultW * defaultH);
      return Math.round(basePrice * ratio * 100) / 100;
    }
    const sqMeters = (widthCm * heightCm) / 10000;
    return Math.round(basePrice * sqMeters * 100) / 100;
  }

  return Math.round(basePrice * 100) / 100;
}

export function calculateInvoiceTotals(
  items: InvoiceItem[],
  discount: number,
  paid: number,
  deliveryFee = 0
): { subtotal: number; discount: number; deliveryFee: number; total: number; remaining: number } {
  const subtotal =
    Math.round(
      items.reduce(
        (sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(0, Number(item.quantity) || 0),
        0
      ) * 100
    ) / 100;
  const safeDiscount = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  const safeDelivery = Math.max(0, Number(deliveryFee) || 0);
  const total = Math.round((subtotal - safeDiscount + safeDelivery) * 100) / 100;
  const safePaid = Math.max(0, Number(paid) || 0);
  const remaining = Math.max(0, Math.round((total - safePaid) * 100) / 100);
  return { subtotal, discount: safeDiscount, deliveryFee: safeDelivery, total, remaining };
}

export interface CourierMonthlyStats {
  ordersCount: number;
  deliveryFeesTotal: number;
  ordersValueTotal: number;
  orders: Invoice[];
}

export function computeCourierMonthlyStats(
  courier: Courier,
  invoices: Invoice[],
  monthKey: string
): CourierMonthlyStats {
  const orders = invoices.filter(
    (inv) =>
      inv.hasDelivery &&
      inv.courierId === courier.id &&
      inv.dateStr.startsWith(monthKey)
  );
  const deliveryFeesTotal =
    Math.round(orders.reduce((sum, inv) => sum + (Number(inv.deliveryFee) || 0), 0) * 100) / 100;
  const ordersValueTotal =
    Math.round(orders.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0) * 100) / 100;
  return {
    ordersCount: orders.length,
    deliveryFeesTotal,
    ordersValueTotal,
    orders,
  };
}

export interface CashflowSummary {
  income: number;
  expense: number;
  net: number;
  count: number;
}

export function computeCashflowSummary(
  transactions: Transaction[],
  filterPrefix?: string
): CashflowSummary {
  const filtered = filterPrefix
    ? transactions.filter((t) => t.dateStr.startsWith(filterPrefix))
    : transactions;

  let income = 0;
  let expense = 0;

  for (const t of filtered) {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      income += amt;
    } else {
      expense += amt;
    }
  }

  income = Math.round(income * 100) / 100;
  expense = Math.round(expense * 100) / 100;
  const net = Math.round((income - expense) * 100) / 100;
  return { income, expense, net, count: filtered.length };
}

export interface DailyStatusSummary extends CashflowSummary {
  dateStr: string;
  isFreshDay: boolean;
}

/**
 * Strictly computes today's status summary using exact YYYY-MM-DD equality.
 * When a new calendar day starts, previous-day transactions never carry over
 * and all counters automatically reset to 0.
 */
export function computeDailyStatusSummary(
  transactions: Transaction[],
  todayStr: string
): DailyStatusSummary {
  const cleanDate = String(todayStr || '').trim().slice(0, 10);
  let income = 0;
  let expense = 0;
  let count = 0;

  for (const t of transactions) {
    if (String(t.dateStr || '').trim().slice(0, 10) !== cleanDate) continue;
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      income += amt;
    } else {
      expense += amt;
    }
    count += 1;
  }

  income = Math.round(income * 100) / 100;
  expense = Math.round(expense * 100) / 100;
  const net = Math.round((income - expense) * 100) / 100;

  return {
    dateStr: cleanDate,
    income,
    expense,
    net,
    count,
    isFreshDay: count === 0,
  };
}

/**
 * Returns true when the calendar day has rolled over to a new local date.
 */
export function hasDayChanged(previousDateStr: string, currentDateStr: string): boolean {
  const prev = String(previousDateStr || '').trim().slice(0, 10);
  const curr = String(currentDateStr || '').trim().slice(0, 10);
  return Boolean(prev && curr && prev !== curr);
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toLocaleString('en-US', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} ج.م`;
}

export function formatPhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return `2${digits}`;
  if (digits.startsWith('20')) return digits;
  return digits;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', enc);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyAttendancePassword(input: string): Promise<boolean> {
  const trimmed = input.trim();
  if (!trimmed) return false;
  const digest = await sha256Hex(trimmed);
  return digest === ATTENDANCE_PASSWORD_HASH;
}

export function sanitizeInvoiceItems(items: InvoiceItem[]): InvoiceItem[] {
  return items.map((item) => {
    const clean: InvoiceItem = {
      id: item.id,
      name: String(item.name || '').trim().slice(0, 200),
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      quantity: Math.max(1, Number(item.quantity) || 1),
      total: Math.round(Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.quantity) || 1) * 100) / 100,
    };
    if (item.productId) clean.productId = String(item.productId);
    if (item.size) clean.size = String(item.size).slice(0, 80);
    if (typeof item.widthCm === 'number' && Number.isFinite(item.widthCm)) {
      clean.widthCm = item.widthCm;
    }
    if (typeof item.heightCm === 'number' && Number.isFinite(item.heightCm)) {
      clean.heightCm = item.heightCm;
    }
    return clean;
  });
}

export function getInvoiceLinkedPaidTotal(
  invoice: Invoice,
  transactions: Transaction[]
): number {
  const numToken = invoice.invoiceNumber?.trim();
  const total = transactions
    .filter((tx) => {
      if (tx.type !== 'income') return false;
      if (tx.referenceId && tx.referenceId === invoice.id) return true;
      if (!tx.referenceId && numToken && tx.description?.includes(numToken)) {
        return true;
      }
      return false;
    })
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  return Math.round(total * 100) / 100;
}

export function findUnlinkedPaidInvoices(
  invoices: Invoice[],
  transactions: Transaction[]
): Array<{ invoice: Invoice; missingAmount: number }> {
  const result: Array<{ invoice: Invoice; missingAmount: number }> = [];
  for (const inv of invoices) {
    const paid = Math.max(0, Number(inv.paid) || 0);
    if (paid <= 0) continue;
    const linked = getInvoiceLinkedPaidTotal(inv, transactions);
    const missing = Math.round((paid - linked) * 100) / 100;
    if (missing > 0.01) {
      result.push({ invoice: inv, missingAmount: missing });
    }
  }
  return result;
}

export const DEFAULT_WHATSAPP_MESSAGE_TEMPLATE = [
  'مرحباً {العميل} 👋',
  'فاتورة مطبعة كريم رقم: {رقم_الفاتورة}',
  'الإجمالي: {الاجمالي}',
  'المدفوع: {المدفوع}',
  '{الحالة}',
  'شكراً لتعاملكم مع مطبعة كريم.',
].join('\n');

export const WHATSAPP_MESSAGE_PLACEHOLDERS = [
  { token: '{العميل}', label: 'اسم العميل' },
  { token: '{رقم_الفاتورة}', label: 'رقم الفاتورة' },
  { token: '{الاجمالي}', label: 'الإجمالي' },
  { token: '{المدفوع}', label: 'المدفوع' },
  { token: '{المتبقي}', label: 'المتبقي' },
  { token: '{الحالة}', label: 'حالة السداد' },
  { token: '{التاريخ}', label: 'التاريخ' },
  { token: '{التوصيل}', label: 'رسوم التوصيل' },
] as const;

export interface WhatsAppMessageData {
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  dateStr?: string;
  total: number;
  paid: number;
  remaining: number;
  deliveryFee?: number;
}

export function buildWhatsAppInvoiceMessage(
  template: string | undefined,
  data: WhatsAppMessageData
): string {
  const source =
    typeof template === 'string' && template.trim().length > 0
      ? template
      : DEFAULT_WHATSAPP_MESSAGE_TEMPLATE;

  const remaining = Math.max(0, Number(data.remaining) || 0);
  const deliveryFee = Math.max(0, Number(data.deliveryFee) || 0);
  const statusText =
    remaining > 0 ? `المتبقي: ${formatCurrency(remaining)}` : 'تم السداد بالكامل ✅';

  const values: Record<string, string> = {
    '{العميل}': data.customerName?.trim() || 'عميلنا العزيز',
    '{رقم_الفاتورة}': data.invoiceNumber?.trim() || '',
    '{الاجمالي}': formatCurrency(Number(data.total) || 0),
    '{المدفوع}': formatCurrency(Number(data.paid) || 0),
    '{المتبقي}': remaining > 0 ? formatCurrency(remaining) : '0 ج.م',
    '{الحالة}': statusText,
    '{التاريخ}': data.dateStr?.trim() || '',
    '{العنوان}': data.customerAddress?.trim() || '',
    '{الهاتف}': data.customerPhone?.trim() || '',
    '{التوصيل}': deliveryFee > 0 ? formatCurrency(deliveryFee) : 'بدون توصيل',
  };

  return source.replace(/\{[^}]+\}/g, (match) =>
    Object.prototype.hasOwnProperty.call(values, match) ? values[match] : match
  );
}

export function normalizeArabicForSearch(text: string): string {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function filterCustomersByPrefix<T extends { name: string; phone?: string }>(
  customers: T[],
  rawQuery: string
): T[] {
  const normalizedQuery = normalizeArabicForSearch(rawQuery);
  if (!normalizedQuery) return customers;
  const digitQuery = rawQuery.replace(/\D/g, '');

  return customers.filter((c) => {
    const normalizedName = normalizeArabicForSearch(c.name);
    if (normalizedName.startsWith(normalizedQuery)) return true;
    if (digitQuery.length > 0 && normalizedQuery === digitQuery) {
      const custDigits = String(c.phone || '').replace(/\D/g, '');
      if (custDigits.startsWith(digitQuery)) return true;
    }
    return false;
  });
}

export interface InvoiceSignatureInput {
  customerName: string;
  customerPhone?: string;
  customerType: CustomerType;
  dateStr: string;
  discount: number;
  hasDelivery?: boolean;
  deliveryFee?: number;
  total: number;
  paid: number;
  items: Array<{
    name: string;
    size?: string;
    unitPrice: number;
    quantity: number;
  }>;
}

export function buildInvoiceDataFingerprint(data: InvoiceSignatureInput): string {
  const name = normalizeArabicForSearch(data.customerName || 'عميل نقدي');
  const phone = String(data.customerPhone || '').replace(/\D/g, '');
  const dateStr = String(data.dateStr || '').trim();
  const discount = Math.round((Math.max(0, Number(data.discount) || 0)) * 100);
  const deliveryFee = data.hasDelivery
    ? Math.round((Math.max(0, Number(data.deliveryFee) || 0)) * 100)
    : 0;
  const total = Math.round((Math.max(0, Number(data.total) || 0)) * 100);
  const paid = Math.round((Math.max(0, Number(data.paid) || 0)) * 100);
  const itemsSig = data.items
    .filter((it) => String(it.name || '').trim().length > 0)
    .map((it) => {
      const itemName = normalizeArabicForSearch(it.name);
      const itemSize = normalizeArabicForSearch(it.size || '');
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitPrice = Math.round((Math.max(0, Number(it.unitPrice) || 0)) * 100);
      return `${itemName}|${itemSize}|${qty}|${unitPrice}`;
    })
    .sort()
    .join(';;');

  return [name, phone, data.customerType, dateStr, discount, deliveryFee, total, paid, itemsSig].join('##');
}

export function findDuplicateInvoice(
  existingInvoices: Invoice[],
  candidate: InvoiceSignatureInput & { invoiceNumber: string; excludeId?: string }
): { invoice: Invoice; reason: 'number' | 'content' } | null {
  const candidateNum = String(candidate.invoiceNumber || '').trim().toLowerCase();
  const candidateFingerprint = buildInvoiceDataFingerprint(candidate);

  if (candidateNum) {
    const sameNumber = existingInvoices.find(
      (inv) =>
        (!candidate.excludeId || inv.id !== candidate.excludeId) &&
        String(inv.invoiceNumber || '').trim().toLowerCase() === candidateNum
    );
    if (sameNumber) {
      return { invoice: sameNumber, reason: 'number' };
    }
  }

  const sameContent = existingInvoices.find(
    (inv) =>
      (!candidate.excludeId || inv.id !== candidate.excludeId) &&
      buildInvoiceDataFingerprint({
        customerName: inv.customerName,
        customerPhone: inv.customerPhone,
        customerType: inv.customerType,
        dateStr: inv.dateStr,
        discount: inv.discount,
        hasDelivery: inv.hasDelivery,
        deliveryFee: inv.deliveryFee,
        total: inv.total,
        paid: inv.paid,
        items: inv.items || [],
      }) === candidateFingerprint
  );

  if (sameContent) {
    return { invoice: sameContent, reason: 'content' };
  }

  return null;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Generates a deterministic Firestore-safe document ID for an invoice based on
 * its normalized invoiceNumber so duplicate documents for the same number
 * cannot exist even across concurrent tabs or devices.
 */
export function buildDeterministicInvoiceId(invoiceNumber: string, fallbackId?: string): string {
  const normalized = String(invoiceNumber || '').trim().toLowerCase();
  if (!normalized) {
    const safeFallback = String(fallbackId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    return safeFallback || generateId('inv');
  }

  const asciiSlug = normalized
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const hasNonAscii = /[^\x20-\x7E]/.test(normalized);
  const needsHash = hasNonAscii || !asciiSlug || normalized.length > 64 || /[^a-z0-9_-]/.test(normalized.replace(/\s+/g, '-'));

  if (needsHash) {
    const prefix = asciiSlug ? `inv-num-${asciiSlug.slice(0, 48)}-` : 'inv-num-';
    return `${prefix}${fnv1aHex(normalized)}`.slice(0, 128);
  }
  return `inv-num-${asciiSlug}`.slice(0, 128);
}

/**
 * Generates a deterministic Firestore-safe ID for an invoice's initial payment
 * transaction so Firestore's write-once transaction rule blocks duplicate income logs.
 */
export function buildInvoicePaymentTxId(invoiceId: string): string {
  const safeInvId = String(invoiceId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 118);
  return `tx-inv-${safeInvId || fnv1aHex(String(invoiceId || ''))}`.slice(0, 128);
}

function extractInvoiceNumberFromTxDescription(desc: string): string {
  const raw = String(desc || '');
  const match = raw.match(/فاتورة\s+رقم\s+([A-Za-z0-9\u0600-\u06FF_-]+)/);
  if (match?.[1]) return match[1].trim().toLowerCase();
  return '';
}

/**
 * Deduplicates invoices by document ID, normalized invoiceNumber, and exact
 * content fingerprint. Keeps the earliest canonical record (preferring
 * deterministic inv-num- IDs on ties) and returns duplicate IDs separately.
 */
export function deduplicateInvoices(invoices: Invoice[]): {
  unique: Invoice[];
  duplicateIds: string[];
} {
  if (invoices.length <= 1) {
    return { unique: [...invoices], duplicateIds: [] };
  }

  // Sort oldest-first so the original invoice wins; prefer deterministic ID on timestamp ties
  const ordered = [...invoices].sort((a, b) => {
    const timeCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
    if (timeCmp !== 0) return timeCmp;
    const aDet = a.id.startsWith('inv-num-') ? 0 : 1;
    const bDet = b.id.startsWith('inv-num-') ? 0 : 1;
    if (aDet !== bDet) return aDet - bDet;
    return (a.id || '').localeCompare(b.id || '');
  });

  const seenIds = new Set<string>();
  const seenNumbers = new Set<string>();
  const seenFingerprints = new Set<string>();
  const unique: Invoice[] = [];
  const duplicateIds: string[] = [];

  for (const inv of ordered) {
    if (seenIds.has(inv.id)) {
      continue;
    }
    const numKey = String(inv.invoiceNumber || '').trim().toLowerCase();
    const fpKey = buildInvoiceDataFingerprint({
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      customerType: inv.customerType,
      dateStr: inv.dateStr,
      discount: inv.discount,
      hasDelivery: inv.hasDelivery,
      deliveryFee: inv.deliveryFee,
      total: inv.total,
      paid: inv.paid,
      items: inv.items || [],
    });

    const isDupByNumber = Boolean(numKey) && seenNumbers.has(numKey);
    const isDupByContent = seenFingerprints.has(fpKey);

    if (isDupByNumber || isDupByContent) {
      seenIds.add(inv.id);
      duplicateIds.push(inv.id);
      continue;
    }

    seenIds.add(inv.id);
    if (numKey) seenNumbers.add(numKey);
    seenFingerprints.add(fpKey);
    unique.push(inv);
  }

  unique.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return { unique, duplicateIds };
}

/**
 * Deduplicates transactions by ID and collapses duplicate initial invoice-sale
 * income entries tied to the same invoice (same referenceId or invoiceNumber,
 * same amount, and same dateStr).
 */
export function deduplicateTransactions(transactions: Transaction[]): {
  unique: Transaction[];
  duplicateIds: string[];
} {
  if (transactions.length <= 1) {
    return { unique: [...transactions], duplicateIds: [] };
  }

  const ordered = [...transactions].sort((a, b) => {
    const aDet = a.id.startsWith('tx-inv-') ? 0 : 1;
    const bDet = b.id.startsWith('tx-inv-') ? 0 : 1;
    const timeCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
    if (aDet !== bDet) return aDet - bDet;
    if (timeCmp !== 0) return timeCmp;
    return (a.id || '').localeCompare(b.id || '');
  });

  const seenIds = new Set<string>();
  const seenInvoiceSaleKeys = new Set<string>();
  const unique: Transaction[] = [];
  const duplicateIds: string[] = [];

  for (const tx of ordered) {
    if (seenIds.has(tx.id)) continue;

    if (tx.type === 'income' && tx.category === 'مبيعات فاتورة') {
      const refKey = String(tx.referenceId || '').trim();
      const numKey = extractInvoiceNumberFromTxDescription(tx.description || '');
      const amountCents = Math.round((Number(tx.amount) || 0) * 100);
      const dateKey = String(tx.dateStr || '').trim().slice(0, 10);

      if (refKey || numKey) {
        const saleKeyRef = refKey ? `ref:${refKey}|${amountCents}|${dateKey}` : '';
        const saleKeyNum = numKey ? `num:${numKey}|${amountCents}|${dateKey}` : '';

        if (
          (saleKeyRef && seenInvoiceSaleKeys.has(saleKeyRef)) ||
          (saleKeyNum && seenInvoiceSaleKeys.has(saleKeyNum))
        ) {
          seenIds.add(tx.id);
          duplicateIds.push(tx.id);
          continue;
        }

        if (saleKeyRef) seenInvoiceSaleKeys.add(saleKeyRef);
        if (saleKeyNum) seenInvoiceSaleKeys.add(saleKeyNum);
      }
    }

    seenIds.add(tx.id);
    unique.push(tx);
  }

  unique.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return { unique, duplicateIds };
}
