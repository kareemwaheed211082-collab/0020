import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEmployeeRates,
  calculateLateMinutes,
  isHalfDayPenalty,
  isFriday,
  calculateEmployeePayroll,
  getNextPaydayInfo,
  sortAndNumberCustomers,
  computeProductUnitPrice,
  calculateInvoiceTotals,
  computeCourierMonthlyStats,
  computeCashflowSummary,
  formatPhoneForWhatsApp,
  verifyAttendancePassword,
  sanitizeInvoiceItems,
  getInvoiceLinkedPaidTotal,
  findUnlinkedPaidInvoices,
  buildWhatsAppInvoiceMessage,
  filterCustomersByPrefix,
  findDuplicateInvoice,
  buildDeterministicInvoiceId,
  buildInvoicePaymentTxId,
  deduplicateInvoices,
  deduplicateTransactions,
} from './calculations';
import type { Courier, Customer, Employee, Invoice, Product, Transaction } from '../types';

test('employee daily and hourly rate auto-calculation', () => {
  const rates = calculateEmployeeRates(6000, 10);
  assert.equal(rates.dailyRate, 200);
  assert.equal(rates.hourlyRate, 20);
});

test('late penalty boundary: 119 mins has no penalty, 120 mins triggers half-day deduction', () => {
  assert.equal(calculateLateMinutes('09:00', '08:50'), 0);
  assert.equal(calculateLateMinutes('09:00', '10:59'), 119);
  assert.equal(isHalfDayPenalty(119), false);

  assert.equal(calculateLateMinutes('09:00', '11:00'), 120);
  assert.equal(isHalfDayPenalty(120), true);
});

test('payroll deducts half-day late penalty and salary advances automatically', () => {
  const emp: Employee = {
    id: 'e1',
    name: 'أحمد حسن',
    role: 'مصمم',
    phone: '01000000000',
    monthlySalary: 6000,
    shiftStart: '09:00',
    shiftEnd: '19:00',
    workHoursPerDay: 10,
  };
  const summary = calculateEmployeePayroll(
    emp,
    [
      {
        id: 'a1',
        employeeId: 'e1',
        employeeName: 'أحمد حسن',
        dateStr: '2026-12-10',
        checkIn: '11:15',
        checkOut: '19:00',
        lateMinutes: 135,
        halfDayPenalty: true,
        status: 'late',
      },
      {
        id: 'a2',
        employeeId: 'e1',
        employeeName: 'أحمد حسن',
        dateStr: '2026-11-10', // previous month, must be ignored
        checkIn: '12:00',
        checkOut: '19:00',
        lateMinutes: 180,
        halfDayPenalty: true,
        status: 'late',
      },
    ],
    [
      {
        id: 'adv1',
        employeeId: 'e1',
        employeeName: 'أحمد حسن',
        amount: 500,
        dateStr: '2026-12-12',
        monthKey: '2026-12',
        reason: 'ظرف طارئ',
      },
    ],
    '2026-12'
  );
  assert.equal(summary.dailyRate, 200);
  assert.equal(summary.penaltyHalfDays, 1);
  assert.equal(summary.penaltyAmount, 100);
  assert.equal(summary.advancesTotal, 500);
  assert.equal(summary.netSalary, 5400);
});

test('next payday is always the 5th of the month', () => {
  const before = getNextPaydayInfo(new Date(2026, 11, 2));
  assert.equal(before.dateStr, '2026-12-05');
  assert.equal(before.daysRemaining, 3);
  assert.equal(before.isPaydayToday, false);

  const exact = getNextPaydayInfo(new Date(2026, 11, 5));
  assert.equal(exact.dateStr, '2026-12-05');
  assert.equal(exact.daysRemaining, 0);
  assert.equal(exact.isPaydayToday, true);

  const after = getNextPaydayInfo(new Date(2026, 11, 19));
  assert.equal(after.dateStr, '2027-01-05');
  assert.equal(after.daysRemaining, 17);
});

test('customers are sorted alphabetically in Arabic and numbered sequentially', () => {
  const list: Customer[] = [
    { id: '1', name: 'ياسر محمود', phone: '', address: '', type: 'retail', invoiceCount: 1, debt: 0, totalSpent: 100 },
    { id: '2', name: 'أحمد علي', phone: '', address: '', type: 'wholesale', invoiceCount: 3, debt: 50, totalSpent: 900 },
    { id: '3', name: 'خالد سمير', phone: '', address: '', type: 'retail', invoiceCount: 2, debt: 0, totalSpent: 300 },
  ];
  const numbered = sortAndNumberCustomers(list);
  assert.equal(numbered[0].name, 'أحمد علي');
  assert.equal(numbered[0].orderNumber, 1);
  assert.equal(numbered[1].name, 'خالد سمير');
  assert.equal(numbered[1].orderNumber, 2);
  assert.equal(numbered[2].name, 'ياسر محمود');
  assert.equal(numbered[2].orderNumber, 3);
});

test('product pricing scales by cm dimensions and respects retail vs wholesale', () => {
  const tableau: Product = {
    id: 'p1',
    name: 'تابلوه خشب',
    categoryId: 'c1',
    unitType: 'cm',
    widthCm: 50,
    heightCm: 70,
    retailPrice: 350,
    wholesalePrice: 280,
  };
  assert.equal(computeProductUnitPrice(tableau, 'retail', 50, 70), 350);
  assert.equal(computeProductUnitPrice(tableau, 'wholesale', 50, 70), 280);
  // Double the area => double the price
  assert.equal(computeProductUnitPrice(tableau, 'retail', 100, 70), 700);
});

test('invoice totals compute subtotal, discount, total, and remaining debt accurately', () => {
  const totals = calculateInvoiceTotals(
    [
      { id: 'i1', name: 'تابلوه', unitPrice: 250, quantity: 2, total: 500 },
      { id: 'i2', name: 'طباعة A4', unitPrice: 10, quantity: 20, total: 200 },
    ],
    50,
    400
  );
  assert.equal(totals.subtotal, 700);
  assert.equal(totals.discount, 50);
  assert.equal(totals.total, 650);
  assert.equal(totals.remaining, 250);
});

test('cashflow summary filters strictly by today date prefix', () => {
  const txs: Transaction[] = [
    { id: 't1', type: 'income', category: 'فاتورة', amount: 1200, description: '', dateStr: '2026-12-19' },
    { id: 't2', type: 'expense', category: 'سلفة', amount: 300, description: '', dateStr: '2026-12-19' },
    { id: 't3', type: 'income', category: 'فاتورة', amount: 5000, description: '', dateStr: '2026-12-18' },
  ];
  const today = computeCashflowSummary(txs, '2026-12-19');
  assert.equal(today.income, 1200);
  assert.equal(today.expense, 300);
  assert.equal(today.net, 900);
  assert.equal(today.count, 2);

  const month = computeCashflowSummary(txs, '2026-12');
  assert.equal(month.income, 6200);
  assert.equal(month.net, 5900);
});

test('WhatsApp phone normalization handles Egyptian mobile numbers', () => {
  assert.equal(formatPhoneForWhatsApp('01012345678'), '201012345678');
  assert.equal(formatPhoneForWhatsApp('+20 11 9876 5432'), '201198765432');
});

test('attendance password verification checks SHA-256 hash accurately', async () => {
  assert.equal(await verifyAttendancePassword('wrong-pass'), false);
  assert.equal(await verifyAttendancePassword(''), false);
  assert.equal(await verifyAttendancePassword('224266225855'), true);
});

test('Friday is treated as an official holiday and ignored in payroll deductions', () => {
  // 2026-12-18 is Friday, 2026-12-19 is Saturday
  assert.equal(isFriday('2026-12-18'), true);
  assert.equal(isFriday('2026-12-19'), false);

  const emp: Employee = {
    id: 'e2',
    name: 'سامي علي',
    role: 'فني',
    phone: '',
    monthlySalary: 6000,
    shiftStart: '09:00',
    shiftEnd: '18:00',
    workHoursPerDay: 9,
  };
  const summary = calculateEmployeePayroll(
    emp,
    [
      {
        id: 'fri',
        employeeId: 'e2',
        employeeName: 'سامي علي',
        dateStr: '2026-12-18', // Friday — must be ignored!
        checkIn: '',
        checkOut: '',
        lateMinutes: 0,
        halfDayPenalty: false,
        status: 'absent',
      },
      {
        id: 'sat',
        employeeId: 'e2',
        employeeName: 'سامي علي',
        dateStr: '2026-12-19', // Saturday — 1 absent day => -200
        checkIn: '',
        checkOut: '',
        lateMinutes: 0,
        halfDayPenalty: false,
        status: 'absent',
      },
    ],
    [],
    '2026-12'
  );
  assert.equal(summary.absentDays, 1);
  assert.equal(summary.absentAmount, 200);
  assert.equal(summary.netSalary, 5800);
});

test('invoice totals include delivery fee and courier stats aggregate monthly orders', () => {
  const totals = calculateInvoiceTotals(
    [{ id: 'i1', name: 'بنر', unitPrice: 100, quantity: 3, total: 300 }],
    20,
    200,
    50
  );
  assert.equal(totals.subtotal, 300);
  assert.equal(totals.deliveryFee, 50);
  assert.equal(totals.total, 330);
  assert.equal(totals.remaining, 130);

  const courier: Courier = { id: 'c1', name: 'سعيد', phone: '0101' };
  const invoices: Invoice[] = [
    {
      id: 'inv1',
      invoiceNumber: 'KP-1',
      customerId: 'u1',
      customerName: 'عميل 1',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 300,
      discount: 0,
      hasDelivery: true,
      deliveryZoneName: 'وسط البلد',
      deliveryFee: 30,
      courierId: 'c1',
      courierName: 'سعيد',
      total: 330,
      paid: 330,
      remaining: 0,
      dateStr: '2026-12-10',
    },
    {
      id: 'inv2',
      invoiceNumber: 'KP-2',
      customerId: 'u2',
      customerName: 'عميل 2',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 200,
      discount: 0,
      hasDelivery: true,
      deliveryZoneName: 'مدينة نصر',
      deliveryFee: 50,
      courierId: 'c1',
      courierName: 'سعيد',
      total: 250,
      paid: 250,
      remaining: 0,
      dateStr: '2026-12-15',
    },
    {
      id: 'inv3', // different month
      invoiceNumber: 'KP-3',
      customerId: 'u3',
      customerName: 'عميل 3',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 100,
      discount: 0,
      hasDelivery: true,
      deliveryZoneName: 'وسط البلد',
      deliveryFee: 30,
      courierId: 'c1',
      courierName: 'سعيد',
      total: 130,
      paid: 130,
      remaining: 0,
      dateStr: '2026-11-28',
    },
  ];
  const stats = computeCourierMonthlyStats(courier, invoices, '2026-12');
  assert.equal(stats.ordersCount, 2);
  assert.equal(stats.deliveryFeesTotal, 80);
  assert.equal(stats.ordersValueTotal, 580);
});

test('sanitizeInvoiceItems removes undefined keys so Firestore never rejects invoices', () => {
  const cleaned = sanitizeInvoiceItems([
    {
      id: 'it-1',
      name: '  تابلوه  ',
      productId: undefined,
      size: '',
      widthCm: undefined,
      heightCm: 70,
      unitPrice: 100,
      quantity: 2,
      total: 0,
    },
  ]);
  assert.equal(cleaned[0].name, 'تابلوه');
  assert.equal(cleaned[0].total, 200);
  assert.equal('productId' in cleaned[0], false);
  assert.equal('size' in cleaned[0], false);
  assert.equal('widthCm' in cleaned[0], false);
  assert.equal(cleaned[0].heightCm, 70);
});

test('findUnlinkedPaidInvoices detects paid invoices missing from transactions and avoids double-counting', () => {
  const invoices: Invoice[] = [
    {
      id: 'inv-a',
      invoiceNumber: 'KP-1010',
      customerId: 'c1',
      customerName: 'عميل أ',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 500,
      discount: 0,
      total: 500,
      paid: 500,
      remaining: 0,
      dateStr: '2026-12-19',
    },
    {
      id: 'inv-b',
      invoiceNumber: 'KP-1011',
      customerId: 'c2',
      customerName: 'عميل ب',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 300,
      discount: 0,
      total: 300,
      paid: 200,
      remaining: 100,
      dateStr: '2026-12-19',
    },
    {
      id: 'inv-c',
      invoiceNumber: 'KP-1012',
      customerId: 'c3',
      customerName: 'عميل ج',
      customerPhone: '',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [],
      subtotal: 400,
      discount: 0,
      total: 400,
      paid: 400,
      remaining: 0,
      dateStr: '2026-12-19',
    },
  ];
  const txs: Transaction[] = [
    // Linked via referenceId
    { id: 't1', type: 'income', category: 'مبيعات فاتورة', amount: 500, description: 'KP-1010', dateStr: '2026-12-19', referenceId: 'inv-a' },
    // Linked via legacy description without referenceId
    { id: 't2', type: 'income', category: 'مبيعات فاتورة', amount: 200, description: 'فاتورة رقم KP-1011 - عميل ب', dateStr: '2026-12-19' },
  ];
  assert.equal(getInvoiceLinkedPaidTotal(invoices[0], txs), 500);
  assert.equal(getInvoiceLinkedPaidTotal(invoices[1], txs), 200);
  const unlinked = findUnlinkedPaidInvoices(invoices, txs);
  assert.equal(unlinked.length, 1);
  assert.equal(unlinked[0].invoice.id, 'inv-c');
  assert.equal(unlinked[0].missingAmount, 400);
});

test('buildWhatsAppInvoiceMessage renders custom templates, placeholders, and free text accurately', () => {
  const defaultMsg = buildWhatsAppInvoiceMessage(undefined, {
    invoiceNumber: 'KP-1050',
    customerName: 'أحمد سامي',
    total: 500,
    paid: 500,
    remaining: 0,
  });
  assert.match(defaultMsg, /مرحباً أحمد سامي/);
  assert.match(defaultMsg, /KP-1050/);
  assert.match(defaultMsg, /تم السداد بالكامل/);

  const customMsg = buildWhatsAppInvoiceMessage(
    'أهلاً {العميل} — طلبك رقم {رقم_الفاتورة} بتاريخ {التاريخ}\nالإجمالي: {الاجمالي} | التوصيل: {التوصيل}\n{الحالة}',
    {
      invoiceNumber: 'KP-1051',
      customerName: 'مكتبة النور',
      dateStr: '2026-12-19',
      total: 450,
      paid: 250,
      remaining: 200,
      deliveryFee: 50,
    }
  );
  assert.equal(
    customMsg,
    'أهلاً مكتبة النور — طلبك رقم KP-1051 بتاريخ 2026-12-19\nالإجمالي: 450 ج.م | التوصيل: 50 ج.م\nالمتبقي: 200 ج.م'
  );

  // Free text without placeholders stays verbatim
  const plainMsg = buildWhatsAppInvoiceMessage('تم تجهيز طلبكم ويمكنكم الاستلام الآن.', {
    invoiceNumber: 'KP-1052',
    customerName: 'عميل',
    total: 100,
    paid: 100,
    remaining: 0,
  });
  assert.equal(plainMsg, 'تم تجهيز طلبكم ويمكنكم الاستلام الآن.');

  // Unknown braces stay untouched
  const unknownMsg = buildWhatsAppInvoiceMessage('مرحباً {غير_معروف}', {
    invoiceNumber: 'KP-1053',
    customerName: 'عميل',
    total: 100,
    paid: 100,
    remaining: 0,
  });
  assert.equal(unknownMsg, 'مرحباً {غير_معروف}');
});

test('filterCustomersByPrefix matches Arabic starting letters with Alef normalization and excludes middle matches', () => {
  const customers: Customer[] = [
    { id: '1', name: 'إسلام عبد الرحمن', phone: '01011223344', address: '', type: 'retail', invoiceCount: 1, debt: 0, totalSpent: 100 },
    { id: '2', name: 'أحمد سامي', phone: '01122334455', address: '', type: 'retail', invoiceCount: 1, debt: 0, totalSpent: 100 },
    { id: '3', name: 'مكتبة النور', phone: '01233445566', address: '', type: 'wholesale', invoiceCount: 1, debt: 0, totalSpent: 100 },
    { id: '4', name: 'شركة الأمل', phone: '01099887766', address: '', type: 'wholesale', invoiceCount: 1, debt: 0, totalSpent: 100 },
  ];

  // Typing bare Alef matches both إسلام and أحمد (starts with normalized ا), not شركة or مكتبة
  const alefMatches = filterCustomersByPrefix(customers, 'ا');
  assert.deepEqual(
    alefMatches.map((c) => c.id),
    ['1', '2']
  );

  // Typing م matches مكتبة النور ONLY (not إسلام even though it ends with م)
  const meemMatches = filterCustomersByPrefix(customers, 'م');
  assert.deepEqual(
    meemMatches.map((c) => c.id),
    ['3']
  );

  // Typing phone prefix works too
  const phoneMatches = filterCustomersByPrefix(customers, '010');
  assert.deepEqual(
    phoneMatches.map((c) => c.id),
    ['1', '4']
  );

  // Empty query returns all
  assert.equal(filterCustomersByPrefix(customers, '  ').length, 4);
});

test('findDuplicateInvoice blocks duplicate invoice numbers and duplicate invoice content even if items are reordered', () => {
  const existing: Invoice[] = [
    {
      id: 'inv-1',
      invoiceNumber: 'KP-1001',
      customerId: 'c1',
      customerName: 'أحمد علي',
      customerPhone: '01012345678',
      customerAddress: '',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [
        { id: 'a', name: 'تابلوه خشب', size: '50×70 سم', unitPrice: 300, quantity: 1, total: 300 },
        { id: 'b', name: 'طباعة A4', size: 'A4', unitPrice: 10, quantity: 5, total: 50 },
      ],
      subtotal: 350,
      discount: 0,
      hasDelivery: false,
      deliveryFee: 0,
      total: 350,
      paid: 350,
      remaining: 0,
      dateStr: '2026-12-20',
    },
  ];

  // Same invoice number => blocked with reason 'number'
  const byNumber = findDuplicateInvoice(existing, {
    invoiceNumber: 'kp-1001 ',
    customerName: 'عميل آخر',
    customerType: 'retail',
    dateStr: '2026-12-20',
    discount: 0,
    total: 100,
    paid: 100,
    items: [{ name: 'كروت', unitPrice: 100, quantity: 1 }],
  });
  assert.equal(byNumber?.reason, 'number');
  assert.equal(byNumber?.invoice.id, 'inv-1');

  // Different invoice number, EXACT same content with reordered items => blocked with reason 'content'
  const byContent = findDuplicateInvoice(existing, {
    invoiceNumber: 'KP-1002',
    customerName: 'احمد علي',
    customerPhone: '010-1234-5678',
    customerType: 'retail',
    dateStr: '2026-12-20',
    discount: 0,
    hasDelivery: false,
    deliveryFee: 0,
    total: 350,
    paid: 350,
    items: [
      { name: 'طباعة A4', size: 'A4', unitPrice: 10, quantity: 5 },
      { name: 'تابلوه خشب', size: '50×70 سم', unitPrice: 300, quantity: 1 },
    ],
  });
  assert.equal(byContent?.reason, 'content');
  assert.equal(byContent?.invoice.id, 'inv-1');

  // Different quantity or different date => ALLOWED
  const diffQty = findDuplicateInvoice(existing, {
    invoiceNumber: 'KP-1002',
    customerName: 'أحمد علي',
    customerPhone: '01012345678',
    customerType: 'retail',
    dateStr: '2026-12-20',
    discount: 0,
    total: 400,
    paid: 400,
    items: [{ name: 'تابلوه خشب', size: '50×70 سم', unitPrice: 300, quantity: 2 }],
  });
  assert.equal(diffQty, null);

  const diffDate = findDuplicateInvoice(existing, {
    invoiceNumber: 'KP-1002',
    customerName: 'أحمد علي',
    customerPhone: '01012345678',
    customerType: 'retail',
    dateStr: '2026-12-21',
    discount: 0,
    total: 350,
    paid: 350,
    items: [
      { name: 'تابلوه خشب', size: '50×70 سم', unitPrice: 300, quantity: 1 },
      { name: 'طباعة A4', size: 'A4', unitPrice: 10, quantity: 5 },
    ],
  });
  assert.equal(diffDate, null);
});

test('buildDeterministicInvoiceId and buildInvoicePaymentTxId return stable Firestore-safe IDs', () => {
  const idRegex = /^[a-zA-Z0-9_-]{1,128}$/;

  const kp1 = buildDeterministicInvoiceId('KP-1005');
  const kp2 = buildDeterministicInvoiceId('  kp-1005  ');
  assert.equal(kp1, 'inv-num-kp-1005');
  assert.equal(kp1, kp2);
  assert.match(kp1, idRegex);

  const ar1 = buildDeterministicInvoiceId('فاتورة-1');
  const ar2 = buildDeterministicInvoiceId('فاتورة-2');
  assert.notEqual(ar1, ar2);
  assert.match(ar1, idRegex);
  assert.match(ar2, idRegex);

  const txId = buildInvoicePaymentTxId(kp1);
  assert.equal(txId, 'tx-inv-inv-num-kp-1005');
  assert.match(txId, idRegex);
  assert.equal(txId, buildInvoicePaymentTxId(kp2));
});

test('deduplicateInvoices collapses duplicate invoice numbers and duplicate content while preserving distinct invoices', () => {
  const base: Invoice = {
    id: 'inv-rand-1',
    invoiceNumber: 'KP-1010',
    customerId: 'c1',
    customerName: 'عميل أ',
    customerPhone: '01012345678',
    customerAddress: '',
    customerType: 'retail',
    sellerName: 'كريم',
    items: [{ id: 'i1', name: 'بنر', unitPrice: 100, quantity: 2, total: 200 }],
    subtotal: 200,
    discount: 0,
    total: 200,
    paid: 200,
    remaining: 0,
    dateStr: '2026-12-21',
    createdAt: '2026-12-21T10:00:00.000Z',
    updatedAt: '2026-12-21T10:00:00.000Z',
  };

  const dupByNumber: Invoice = {
    ...base,
    id: 'inv-rand-2',
    createdAt: '2026-12-21T10:00:02.000Z',
  };

  const dupByContentDiffNumber: Invoice = {
    ...base,
    id: 'inv-rand-3',
    invoiceNumber: 'KP-1011',
    createdAt: '2026-12-21T10:00:05.000Z',
  };

  const distinct: Invoice = {
    ...base,
    id: 'inv-num-kp-1012',
    invoiceNumber: 'KP-1012',
    total: 300,
    paid: 300,
    items: [{ id: 'i2', name: 'بنر', unitPrice: 100, quantity: 3, total: 300 }],
    createdAt: '2026-12-21T10:05:00.000Z',
  };

  const { unique, duplicateIds } = deduplicateInvoices([
    distinct,
    dupByContentDiffNumber,
    dupByNumber,
    base,
  ]);
  assert.equal(unique.length, 2);
  assert.deepEqual(unique.map((u) => u.id), ['inv-num-kp-1012', 'inv-rand-1']);
  assert.deepEqual(duplicateIds.sort(), ['inv-rand-2', 'inv-rand-3']);
});

test('deduplicateTransactions collapses duplicate invoice-sale records without dropping separate manual or collection entries', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-auto-race-1',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 500,
      description: 'فاتورة رقم KP-1020 - عميل س',
      dateStr: '2026-12-21',
      referenceId: 'inv-num-kp-1020',
      createdAt: '2026-12-21T10:00:00.100Z',
    },
    {
      id: 'tx-inv-inv-num-kp-1020',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 500,
      description: 'فاتورة رقم KP-1020 - عميل س',
      dateStr: '2026-12-21',
      referenceId: 'inv-num-kp-1020',
      createdAt: '2026-12-21T10:00:00.500Z',
    },
    // Different category (partial collection) must be kept
    {
      id: 'tx-collect-1',
      type: 'income',
      category: 'تحصيل متبقي فاتورة',
      amount: 500,
      description: 'تحصيل متبقي فاتورة رقم KP-1020 - عميل س',
      dateStr: '2026-12-21',
      referenceId: 'inv-num-kp-1020',
      createdAt: '2026-12-21T12:00:00.000Z',
    },
    // Two separate manual entries without referenceId/invoice number must both be kept
    {
      id: 'tx-manual-1',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 200,
      description: 'تحصيل نقدي مباشر',
      dateStr: '2026-12-21',
      createdAt: '2026-12-21T13:00:00.000Z',
    },
    {
      id: 'tx-manual-2',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 200,
      description: 'تحصيل نقدي مباشر',
      dateStr: '2026-12-21',
      createdAt: '2026-12-21T13:05:00.000Z',
    },
  ];

  const { unique, duplicateIds } = deduplicateTransactions(txs);
  assert.equal(unique.length, 4);
  assert.deepEqual(duplicateIds, ['tx-auto-race-1']);
  assert.ok(unique.some((t) => t.id === 'tx-inv-inv-num-kp-1020'));
  assert.ok(unique.some((t) => t.id === 'tx-collect-1'));
  assert.ok(unique.some((t) => t.id === 'tx-manual-1'));
  assert.ok(unique.some((t) => t.id === 'tx-manual-2'));
});
