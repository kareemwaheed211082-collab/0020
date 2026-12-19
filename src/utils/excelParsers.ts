import type {
  Category,
  Customer,
  CustomerType,
  DeliveryZone,
  Product,
  ProductUnitType,
} from '../types';

export type ImportMode = 'upsert' | 'skip';

export interface ParsedRowError {
  rowNumber: number; // 1-based Excel row (header is row 1, first data row is row 2)
  reason: string;
}

export interface ParsedZoneRow {
  rowNumber: number;
  name: string;
  price: number;
  notes: string;
}

export interface ParsedCustomerRow {
  rowNumber: number;
  name: string;
  phone: string;
  address: string;
  type: CustomerType;
  debt: number;
}

export interface ParsedProductRow {
  rowNumber: number;
  name: string;
  categoryName: string;
  unitType: ProductUnitType;
  defaultSize: string;
  widthCm?: number;
  heightCm?: number;
  retailPrice: number;
  wholesalePrice: number;
  notes: string;
}

export interface ParseResult<T> {
  rows: T[];
  errors: ParsedRowError[];
}

export type RawExcelRow = Record<string, unknown>;

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/** Normalize Arabic/English text for tolerant header & duplicate matching */
export function normalizeKey(raw: string): string {
  return toAsciiDigits(String(raw ?? ''))
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove tashkeel & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s_\-()/\\]+/g, '');
}

/** Normalize entity name for duplicate checks (preserves spacing semantics slightly) */
export function normalizeNameKey(raw: string): string {
  return toAsciiDigits(String(raw ?? ''))
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function cleanString(val: unknown, maxLen = 300): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function parseNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  const str = toAsciiDigits(String(val ?? ''))
    .replace(/ج\.?\s*م\.?/gi, '')
    .replace(/egp/gi, '')
    .replace(/سم|cm/gi, '')
    .replace(/[,٬\s]/g, '')
    .replace(/[٫]/g, '.')
    .trim();
  if (!str) return fallback;
  const num = Number(str);
  return Number.isFinite(num) ? num : NaN;
}

export function normalizePhone(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = toAsciiDigits(String(val)).trim();
  // Handle Excel scientific notation or trailing ".0"
  if (/^\d+\.0+$/.test(str)) {
    str = str.replace(/\.0+$/, '');
  }
  const cleaned = str.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  // Restore missing leading zero for Egyptian 10-digit mobile numbers (10/11/12/15...)
  if (/^1[0125]\d{8}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned.slice(0, 40);
}

export function normalizeCustomerType(val: unknown): CustomerType {
  const k = normalizeKey(String(val ?? ''));
  if (k === 'جمله' || k === 'wholesale' || k === 'ws' || k.includes('جمل')) {
    return 'wholesale';
  }
  return 'retail';
}

export function normalizeUnitType(val: unknown): ProductUnitType {
  const k = normalizeKey(String(val ?? ''));
  if (!k) return 'piece';
  if (k.includes('سم') || k.includes('cm') || k.includes('طولوعرض') || k.includes('مساح')) {
    return 'cm';
  }
  if (k.includes('ورق') || k.includes('paper') || /^a[0-6]$/.test(k) || /^b[0-6]$/.test(k)) {
    return 'paper';
  }
  if (k.includes('متر') || k.includes('meter')) {
    return 'meter';
  }
  return 'piece';
}

function getCellByAliases(row: RawExcelRow, aliases: string[]): unknown {
  const normalizedEntries = Object.entries(row).map(([k, v]) => [normalizeKey(k), v] as const);
  const aliasSet = new Set(aliases.map(normalizeKey));
  for (const [normKey, val] of normalizedEntries) {
    if (aliasSet.has(normKey)) {
      return val;
    }
  }
  // Secondary substring match for slightly longer descriptive headers (e.g. "سعر التوصيل (ج.م)")
  for (const alias of aliases.map(normalizeKey)) {
    if (alias.length < 3) continue;
    for (const [normKey, val] of normalizedEntries) {
      if (normKey.includes(alias)) return val;
    }
  }
  return undefined;
}

function isRowCompletelyEmpty(row: RawExcelRow): boolean {
  return Object.values(row).every((v) => v === null || v === undefined || String(v).trim() === '');
}

// ---------- ZONES ----------
const ZONE_NAME_ALIASES = ['اسم المنطقه', 'المنطقه', 'المكان', 'الحي', 'zone', 'name', 'area'];
const ZONE_PRICE_ALIASES = ['سعر التوصيل', 'السعر', 'التكلفه', 'الرسوم', 'سعر', 'price', 'fee', 'cost'];
const NOTES_ALIASES = ['ملاحظات', 'ملاحظه', 'تفاصيل', 'وصف', 'notes', 'note', 'description'];

export function parseZoneRows(rawRows: RawExcelRow[]): ParseResult<ParsedZoneRow> {
  const rows: ParsedZoneRow[] = [];
  const errors: ParsedRowError[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    if (isRowCompletelyEmpty(raw)) return;

    const name = cleanString(getCellByAliases(raw, ZONE_NAME_ALIASES), 120);
    if (!name) {
      errors.push({ rowNumber, reason: 'اسم المنطقة فارغ أو غير موجود' });
      return;
    }

    const rawPrice = getCellByAliases(raw, ZONE_PRICE_ALIASES);
    const price = parseNumber(rawPrice, 0);
    if (!Number.isFinite(price) || price < 0) {
      errors.push({ rowNumber, reason: `سعر التوصيل غير صحيح للمنطقة "${name}"` });
      return;
    }

    const notes = cleanString(getCellByAliases(raw, NOTES_ALIASES), 300);
    rows.push({
      rowNumber,
      name,
      price: Math.round(Math.min(1000000, price) * 100) / 100,
      notes,
    });
  });

  return { rows, errors };
}

export function planZoneImport(
  parsed: ParsedZoneRow[],
  existing: DeliveryZone[],
  mode: ImportMode
): {
  toCreate: Array<Omit<DeliveryZone, 'id'>>;
  toUpdate: Array<{ id: string; patch: Partial<Omit<DeliveryZone, 'id'>> }>;
  skippedCount: number;
} {
  const byName = new Map<string, DeliveryZone>();
  existing.forEach((z) => byName.set(normalizeNameKey(z.name), z));

  const seenInFile = new Map<string, number>();
  const toCreate: Array<Omit<DeliveryZone, 'id'>> = [];
  const toUpdate: Array<{ id: string; patch: Partial<Omit<DeliveryZone, 'id'>> }> = [];
  let skippedCount = 0;

  for (const row of parsed) {
    const key = normalizeNameKey(row.name);
    // Deduplicate rows within the uploaded file itself (last row wins in upsert, first wins in skip)
    if (seenInFile.has(key)) {
      skippedCount += 1;
      continue;
    }
    seenInFile.set(key, row.rowNumber);

    const match = byName.get(key);
    if (match) {
      if (mode === 'skip') {
        skippedCount += 1;
      } else {
        toUpdate.push({
          id: match.id,
          patch: {
            name: row.name,
            price: row.price,
            notes: row.notes || match.notes || '',
          },
        });
      }
    } else {
      toCreate.push({
        name: row.name,
        price: row.price,
        notes: row.notes,
      });
    }
  }

  return { toCreate, toUpdate, skippedCount };
}

// ---------- CUSTOMERS ----------
const CUST_NAME_ALIASES = ['اسم العميل', 'العميل', 'الاسم', 'customer', 'name'];
const CUST_PHONE_ALIASES = ['رقم الهاتف', 'الهاتف', 'الموبايل', 'التليفون', 'رقم التليفون', 'phone', 'mobile', 'tel'];
const CUST_ADDR_ALIASES = ['العنوان', 'المنطقه', 'المكان', 'address', 'location'];
const CUST_TYPE_ALIASES = ['النوع', 'نوع العميل', 'تصنيف', 'type', 'customertype'];
const CUST_DEBT_ALIASES = ['المديونيه', 'مديونيه سابقه', 'مديونيه', 'المتبقي', 'الرصيد', 'debt', 'balance'];

export function parseCustomerRows(rawRows: RawExcelRow[]): ParseResult<ParsedCustomerRow> {
  const rows: ParsedCustomerRow[] = [];
  const errors: ParsedRowError[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    if (isRowCompletelyEmpty(raw)) return;

    const name = cleanString(getCellByAliases(raw, CUST_NAME_ALIASES), 150);
    if (!name) {
      errors.push({ rowNumber, reason: 'اسم العميل فارغ أو غير موجود' });
      return;
    }

    const phone = normalizePhone(getCellByAliases(raw, CUST_PHONE_ALIASES));
    const address = cleanString(getCellByAliases(raw, CUST_ADDR_ALIASES), 300);
    const type = normalizeCustomerType(getCellByAliases(raw, CUST_TYPE_ALIASES));
    const debtVal = parseNumber(getCellByAliases(raw, CUST_DEBT_ALIASES), 0);
    if (!Number.isFinite(debtVal) || debtVal < 0) {
      errors.push({ rowNumber, reason: `قيمة المديونية غير صحيحة للعميل "${name}"` });
      return;
    }

    rows.push({
      rowNumber,
      name,
      phone,
      address,
      type,
      debt: Math.round(Math.min(100000000, debtVal) * 100) / 100,
    });
  });

  return { rows, errors };
}

export function planCustomerImport(
  parsed: ParsedCustomerRow[],
  existing: Customer[],
  mode: ImportMode
): {
  toCreate: Array<Omit<Customer, 'id' | 'invoiceCount' | 'totalSpent'>>;
  toUpdate: Array<{ id: string; patch: Partial<Omit<Customer, 'id'>> }>;
  skippedCount: number;
} {
  const byName = new Map<string, Customer>();
  const byPhone = new Map<string, Customer>();
  existing.forEach((c) => {
    byName.set(normalizeNameKey(c.name), c);
    const ph = normalizePhone(c.phone);
    if (ph) byPhone.set(ph, c);
  });

  const seenNames = new Set<string>();
  const toCreate: Array<Omit<Customer, 'id' | 'invoiceCount' | 'totalSpent'>> = [];
  const toUpdate: Array<{ id: string; patch: Partial<Omit<Customer, 'id'>> }> = [];
  let skippedCount = 0;

  for (const row of parsed) {
    const nameKey = normalizeNameKey(row.name);
    if (seenNames.has(nameKey)) {
      skippedCount += 1;
      continue;
    }
    seenNames.add(nameKey);

    const match = byName.get(nameKey) || (row.phone ? byPhone.get(row.phone) : undefined);
    if (match) {
      if (mode === 'skip') {
        skippedCount += 1;
      } else {
        toUpdate.push({
          id: match.id,
          patch: {
            name: row.name,
            phone: row.phone || match.phone || '',
            address: row.address || match.address || '',
            type: row.type,
            debt: row.debt,
            // Preserve invoiceCount & totalSpent
          },
        });
      }
    } else {
      toCreate.push({
        name: row.name,
        phone: row.phone,
        address: row.address,
        type: row.type,
        debt: row.debt,
      });
    }
  }

  return { toCreate, toUpdate, skippedCount };
}

// ---------- PRODUCTS ----------
const PROD_NAME_ALIASES = ['اسم المنتج', 'المنتج', 'الصنف', 'product', 'name', 'item'];
const PROD_CAT_ALIASES = ['الفئه', 'التصنيف', 'القسم', 'category', 'group'];
const PROD_UNIT_ALIASES = ['نوع المقاس', 'الوحده', 'النوع', 'unit', 'unittype'];
const PROD_SIZE_ALIASES = ['المقاس الافتراضي', 'المقاس', 'مقاس', 'size', 'defaultsize'];
const PROD_WIDTH_ALIASES = ['العرض سم', 'العرض', 'عرض', 'width', 'widthcm'];
const PROD_HEIGHT_ALIASES = ['الطول سم', 'الطول', 'الارتفاع', 'طول', 'height', 'heightcm'];
const PROD_RETAIL_ALIASES = ['سعر القطاعي', 'قطاعي', 'سعر قطاعي', 'retail', 'retailprice'];
const PROD_WHOLESALE_ALIASES = ['سعر الجمله', 'جمله', 'سعر جمله', 'wholesale', 'wholesaleprice'];

function parseDimensionsFromSizeText(sizeText: string): { w?: number; h?: number } {
  const clean = toAsciiDigits(sizeText);
  const m = /(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+(?:\.\d+)?)/.exec(clean);
  if (!m) return {};
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h)) {
    return { w, h };
  }
  return {};
}

export function parseProductRows(rawRows: RawExcelRow[]): ParseResult<ParsedProductRow> {
  const rows: ParsedProductRow[] = [];
  const errors: ParsedRowError[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    if (isRowCompletelyEmpty(raw)) return;

    const name = cleanString(getCellByAliases(raw, PROD_NAME_ALIASES), 150);
    if (!name) {
      errors.push({ rowNumber, reason: 'اسم المنتج فارغ أو غير موجود' });
      return;
    }

    const categoryName = cleanString(getCellByAliases(raw, PROD_CAT_ALIASES), 100) || 'عام';
    const rawUnit = getCellByAliases(raw, PROD_UNIT_ALIASES);
    let defaultSize = cleanString(getCellByAliases(raw, PROD_SIZE_ALIASES), 60);

    let unitType = normalizeUnitType(rawUnit);
    // If unit wasn't specified explicitly, infer from size text
    if (!rawUnit && defaultSize) {
      if (/^a[0-6]$|^b[0-6]$/i.test(defaultSize)) {
        unitType = 'paper';
      } else if (/\d+\s*[xX×*]\s*\d+/.test(toAsciiDigits(defaultSize))) {
        unitType = 'cm';
      }
    }

    let widthCm: number | undefined;
    let heightCm: number | undefined;
    if (unitType === 'cm') {
      const wRaw = getCellByAliases(raw, PROD_WIDTH_ALIASES);
      const hRaw = getCellByAliases(raw, PROD_HEIGHT_ALIASES);
      const wParsed = wRaw !== undefined && wRaw !== '' ? parseNumber(wRaw, 0) : 0;
      const hParsed = hRaw !== undefined && hRaw !== '' ? parseNumber(hRaw, 0) : 0;
      if (Number.isFinite(wParsed) && wParsed > 0) widthCm = wParsed;
      if (Number.isFinite(hParsed) && hParsed > 0) heightCm = hParsed;
      if ((!widthCm || !heightCm) && defaultSize) {
        const dims = parseDimensionsFromSizeText(defaultSize);
        if (!widthCm && dims.w) widthCm = dims.w;
        if (!heightCm && dims.h) heightCm = dims.h;
      }
      if (widthCm && heightCm && !defaultSize) {
        defaultSize = `${widthCm}×${heightCm} سم`;
      }
    }

    const retailPrice = parseNumber(getCellByAliases(raw, PROD_RETAIL_ALIASES), 0);
    if (!Number.isFinite(retailPrice) || retailPrice < 0) {
      errors.push({ rowNumber, reason: `سعر القطاعي غير صحيح للمنتج "${name}"` });
      return;
    }

    const wholesaleRaw = getCellByAliases(raw, PROD_WHOLESALE_ALIASES);
    const wholesalePrice =
      wholesaleRaw === undefined || String(wholesaleRaw).trim() === ''
        ? retailPrice
        : parseNumber(wholesaleRaw, retailPrice);
    if (!Number.isFinite(wholesalePrice) || wholesalePrice < 0) {
      errors.push({ rowNumber, reason: `سعر الجملة غير صحيح للمنتج "${name}"` });
      return;
    }

    const notes = cleanString(getCellByAliases(raw, NOTES_ALIASES), 300);

    rows.push({
      rowNumber,
      name,
      categoryName,
      unitType,
      defaultSize,
      ...(widthCm !== undefined ? { widthCm } : {}),
      ...(heightCm !== undefined ? { heightCm } : {}),
      retailPrice: Math.round(Math.min(100000000, retailPrice) * 100) / 100,
      wholesalePrice: Math.round(Math.min(100000000, wholesalePrice) * 100) / 100,
      notes,
    });
  });

  return { rows, errors };
}

export function planProductImport(
  parsed: ParsedProductRow[],
  existingProducts: Product[],
  existingCategories: Category[],
  mode: ImportMode
): {
  newCategoryNames: string[];
  toCreate: Array<Omit<Product, 'id'> & { __categoryName: string }>;
  toUpdate: Array<{ id: string; patch: Partial<Omit<Product, 'id'>>; __categoryName: string }>;
  skippedCount: number;
} {
  const catKeySet = new Set(existingCategories.map((c) => normalizeNameKey(c.name)));
  const newCategoryNamesMap = new Map<string, string>();
  const byName = new Map<string, Product>();
  existingProducts.forEach((p) => byName.set(normalizeNameKey(p.name), p));

  const seenNames = new Set<string>();
  const toCreate: Array<Omit<Product, 'id'> & { __categoryName: string }> = [];
  const toUpdate: Array<{ id: string; patch: Partial<Omit<Product, 'id'>>; __categoryName: string }> = [];
  let skippedCount = 0;

  for (const row of parsed) {
    const key = normalizeNameKey(row.name);
    if (seenNames.has(key)) {
      skippedCount += 1;
      continue;
    }
    seenNames.add(key);

    const match = byName.get(key);
    const catKey = normalizeNameKey(row.categoryName);
    if (!catKeySet.has(catKey) && !newCategoryNamesMap.has(catKey)) {
      newCategoryNamesMap.set(catKey, row.categoryName);
    }

    if (match) {
      if (mode === 'skip') {
        skippedCount += 1;
      } else {
        toUpdate.push({
          id: match.id,
          __categoryName: row.categoryName,
          patch: {
            name: row.name,
            unitType: row.unitType,
            defaultSize: row.defaultSize,
            ...(row.unitType === 'cm' && typeof row.widthCm === 'number' ? { widthCm: row.widthCm } : {}),
            ...(row.unitType === 'cm' && typeof row.heightCm === 'number' ? { heightCm: row.heightCm } : {}),
            retailPrice: row.retailPrice,
            wholesalePrice: row.wholesalePrice,
            notes: row.notes || match.notes || '',
          },
        });
      }
    } else {
      toCreate.push({
        __categoryName: row.categoryName,
        name: row.name,
        categoryId: '',
        unitType: row.unitType,
        defaultSize: row.defaultSize,
        ...(row.unitType === 'cm' && typeof row.widthCm === 'number' ? { widthCm: row.widthCm } : {}),
        ...(row.unitType === 'cm' && typeof row.heightCm === 'number' ? { heightCm: row.heightCm } : {}),
        retailPrice: row.retailPrice,
        wholesalePrice: row.wholesalePrice,
        notes: row.notes,
      });
    }
  }

  return {
    newCategoryNames: Array.from(newCategoryNamesMap.values()),
    toCreate,
    toUpdate,
    skippedCount,
  };
}

export const UNIT_TYPE_ARABIC_LABEL: Record<ProductUnitType, string> = {
  cm: 'مقاس بالسم',
  paper: 'ورق',
  piece: 'قطعة',
  meter: 'متر',
};
