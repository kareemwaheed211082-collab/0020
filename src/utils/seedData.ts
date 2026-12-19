import type {
  AlertEvent,
  AttendanceRecord,
  Category,
  Courier,
  Customer,
  DeliveryZone,
  Employee,
  Invoice,
  Product,
  SalaryAdvance,
  ThemeSettings,
  Transaction,
} from '../types';
import {
  DEFAULT_WHATSAPP_MESSAGE_TEMPLATE,
  getLocalDateStr,
  getMonthKey,
} from './calculations';

export const DEFAULT_INVOICE_CONFIG = {
  showLogo: true,
  logoPosition: 'right' as const,
  logoSize: 72,
  headerBg: '#637EE7',
  headerTextColor: '#FFFFFF',
  accentColor: '#637EE7',
  tableHeaderBg: '#EEF2FF',
  tableBorderColor: '#CBD5E1',
  bodyTextColor: '#0F172A',
  pageBgColor: '#FFFFFF',
  showSeller: true,
  showCustomerPhone: true,
  showCustomerAddress: true,
  showNotes: true,
  showSignature: true,
  shopTitle: 'مطبعة كريم',
  shopSubtitle: 'لخدمات الدعاية والإعلان المتكاملة والطباعة الحديثة',
  shopPhone: '01000000000',
  shopAddress: 'العنوان الرئيسي - مصر',
  footerNote: 'شكراً لتعاملكم مع مطبعة كريم — يرجى مراجعة الأصناف عند الاستلام.',
  paddingMm: 10,
  fontSizePx: 13,
  sectionOrder: ['header', 'customer', 'items', 'totals', 'footer'] as const,
  whatsappMessageTemplate: DEFAULT_WHATSAPP_MESSAGE_TEMPLATE,
};

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  darkMode: false,
  sidebarPosition: 'right',
  textAlign: 'right',
  fontSize: 15,
  iconSize: 18,
  accentColor: '#637EE7',
  bgColor: '#F4F6FB',
  surfaceColor: '#FFFFFF',
  textColor: '#0F172A',
  iconColor: '#637EE7',
  sidebarColor: '#FFFFFF',
  soundAlerts: true,
  browserAlerts: true,
  invoiceConfig: {
    ...DEFAULT_INVOICE_CONFIG,
    sectionOrder: [...DEFAULT_INVOICE_CONFIG.sectionOrder],
  },
};

export const DARK_THEME_DEFAULTS = {
  bgColor: '#0B1120',
  surfaceColor: '#111827',
  textColor: '#F1F5F9',
  sidebarColor: '#0F172A',
};

export const LIGHT_THEME_DEFAULTS = {
  bgColor: '#F4F6FB',
  surfaceColor: '#FFFFFF',
  textColor: '#0F172A',
  sidebarColor: '#FFFFFF',
};

export function createSeedData() {
  const today = getLocalDateStr();
  const month = getMonthKey();
  const nowIso = new Date().toISOString();

  const categories: Category[] = [
    { id: 'cat-tableaux', name: 'تابلوهات خشب', createdAt: nowIso, updatedAt: nowIso },
    { id: 'cat-paper', name: 'مطبوعات ورقية', createdAt: nowIso, updatedAt: nowIso },
    { id: 'cat-outdoor', name: 'بنر وفينيل', createdAt: nowIso, updatedAt: nowIso },
    { id: 'cat-cards', name: 'كروت وبروشورات', createdAt: nowIso, updatedAt: nowIso },
  ];

  const products: Product[] = [
    {
      id: 'prod-tab-50x70',
      name: 'تابلوه خشب MDF مطبوع',
      categoryId: 'cat-tableaux',
      unitType: 'cm',
      defaultSize: '50×70 سم',
      widthCm: 50,
      heightCm: 70,
      retailPrice: 320,
      wholesalePrice: 240,
      notes: 'يشمل طباعة فينيل مط + لامينيشن حراري',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'prod-a4-color',
      name: 'طباعة ورق كوشيه A4 ألوان',
      categoryId: 'cat-paper',
      unitType: 'paper',
      defaultSize: 'A4',
      retailPrice: 12,
      wholesalePrice: 8,
      notes: 'ورق 150 جرام وش واحد',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'prod-a3-color',
      name: 'طباعة ورق كوشيه A3 ألوان',
      categoryId: 'cat-paper',
      unitType: 'paper',
      defaultSize: 'A3',
      retailPrice: 22,
      wholesalePrice: 15,
      notes: 'ورق 200 جرام عالي الجودة',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'prod-banner',
      name: 'بنر إعلاني خارجي (بالمتر)',
      categoryId: 'cat-outdoor',
      unitType: 'cm',
      defaultSize: '100×100 سم',
      widthCm: 100,
      heightCm: 100,
      retailPrice: 95,
      wholesalePrice: 70,
      notes: 'خامة 440 جرام مقاوم للشمس',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'prod-cards-1000',
      name: 'كروت شخصية (ألف كارت وش وظهر)',
      categoryId: 'cat-cards',
      unitType: 'piece',
      defaultSize: '9×5 سم',
      retailPrice: 350,
      wholesalePrice: 260,
      notes: 'ورق 350 جرام سلوفان مط',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const customers: Customer[] = [
    {
      id: 'cust-1',
      name: 'إسلام عبد الرحمن',
      phone: '01011223344',
      address: 'شارع النصر - بجوار البنك',
      type: 'retail',
      invoiceCount: 2,
      debt: 150,
      totalSpent: 790,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'cust-2',
      name: 'شركة الأمل للدعاية',
      phone: '01122334455',
      address: 'وسط البلد - عمارة 14',
      type: 'wholesale',
      invoiceCount: 5,
      debt: 600,
      totalSpent: 4850,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'cust-3',
      name: 'مكتبة النور الحديثة',
      phone: '01233445566',
      address: 'ميدان المحطة',
      type: 'wholesale',
      invoiceCount: 3,
      debt: 0,
      totalSpent: 2100,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const employees: Employee[] = [
    {
      id: 'emp-1',
      name: 'محمد السيد',
      role: 'فني طباعة ديجيتال',
      phone: '01099887766',
      monthlySalary: 6000,
      shiftStart: '09:00',
      shiftEnd: '18:00',
      workHoursPerDay: 9,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'emp-2',
      name: 'علي طارق',
      role: 'مصمم جرافيك',
      phone: '01155443322',
      monthlySalary: 7500,
      shiftStart: '10:00',
      shiftEnd: '19:00',
      workHoursPerDay: 9,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'emp-3',
      name: 'مصطفى جمال',
      role: 'مسؤول تشطيب وتابلوهات',
      phone: '01288776655',
      monthlySalary: 5400,
      shiftStart: '09:00',
      shiftEnd: '18:00',
      workHoursPerDay: 9,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'att-1',
      employeeId: 'emp-1',
      employeeName: 'محمد السيد',
      dateStr: today,
      checkIn: '09:05',
      checkOut: '',
      lateMinutes: 5,
      halfDayPenalty: false,
      status: 'present',
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'att-2',
      employeeId: 'emp-2',
      employeeName: 'علي طارق',
      dateStr: today,
      checkIn: '12:15',
      checkOut: '',
      lateMinutes: 135,
      halfDayPenalty: true,
      status: 'late',
      notes: 'تأخير أكثر من ساعتين - خصم نصف يوم تلقائي',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const advances: SalaryAdvance[] = [
    {
      id: 'adv-1',
      employeeId: 'emp-3',
      employeeName: 'مصطفى جمال',
      amount: 400,
      dateStr: today,
      monthKey: month,
      reason: 'سلفة شخصية',
      createdAt: nowIso,
    },
  ];

  const invoices: Invoice[] = [
    {
      id: 'inv-1001',
      invoiceNumber: 'KP-1001',
      customerId: 'cust-1',
      customerName: 'إسلام عبد الرحمن',
      customerPhone: '01011223344',
      customerAddress: 'شارع النصر - بجوار البنك',
      customerType: 'retail',
      sellerName: 'كريم',
      items: [
        {
          id: 'item-1',
          productId: 'prod-tab-50x70',
          name: 'تابلوه خشب MDF مطبوع',
          size: '50×70 سم',
          widthCm: 50,
          heightCm: 70,
          unitPrice: 320,
          quantity: 2,
          total: 640,
        },
        {
          id: 'item-2',
          productId: 'prod-a4-color',
          name: 'طباعة ورق كوشيه A4 ألوان',
          size: 'A4',
          unitPrice: 12,
          quantity: 12,
          total: 144,
        },
      ],
      subtotal: 784,
      discount: 0,
      total: 784,
      paid: 634,
      remaining: 150,
      dateStr: today,
      notes: 'تسليم خلال يوم عمل',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 634,
      description: 'دفعة من فاتورة رقم KP-1001 - إسلام عبد الرحمن',
      dateStr: today,
      referenceId: 'inv-1001',
      createdAt: nowIso,
    },
    {
      id: 'tx-2',
      type: 'income',
      category: 'مبيعات فاتورة',
      amount: 1450,
      description: 'تحصيل طلبية بنر - شركة الأمل للدعاية',
      dateStr: today,
      createdAt: nowIso,
    },
    {
      id: 'tx-3',
      type: 'expense',
      category: 'سلفة موظف',
      amount: 400,
      description: 'سلفة لمصطفى جمال - سلفة شخصية',
      dateStr: today,
      referenceId: 'adv-1',
      createdAt: nowIso,
    },
    {
      id: 'tx-4',
      type: 'expense',
      category: 'خامات وأحبار',
      amount: 320,
      description: 'شراء رول فينيل لامع',
      dateStr: today,
      createdAt: nowIso,
    },
  ];

  const alerts: AlertEvent[] = [
    {
      id: 'al-1',
      title: 'تسجيل سلفة موظف',
      message: 'تم صرف سلفة بقيمة 400 ج.م للموظف مصطفى جمال',
      alertType: 'advance',
      dateStr: today,
      seen: false,
      createdAt: nowIso,
    },
    {
      id: 'al-2',
      title: 'تنبيه تأخير حضور',
      message: 'علي طارق سجل حضور متأخر 135 دقيقة — خصم نصف يوم تلقائي',
      alertType: 'attendance',
      dateStr: today,
      seen: false,
      createdAt: nowIso,
    },
  ];

  const deliveryZones: DeliveryZone[] = [
    { id: 'zone-center', name: 'وسط البلد', price: 30, notes: 'توصيل خلال ساعتين', createdAt: nowIso, updatedAt: nowIso },
    { id: 'zone-nasr', name: 'مدينة نصر', price: 50, notes: 'توصيل في نفس اليوم', createdAt: nowIso, updatedAt: nowIso },
    { id: 'zone-maadi', name: 'المعادي', price: 45, notes: '', createdAt: nowIso, updatedAt: nowIso },
  ];

  const couriers: Courier[] = [
    { id: 'cour-1', name: 'سعيد فتحي', phone: '01044556677', notes: 'موتوسيكل - وردية صباحية', createdAt: nowIso, updatedAt: nowIso },
    { id: 'cour-2', name: 'كريم ناصر', phone: '01188990011', notes: 'وردية مسائية', createdAt: nowIso, updatedAt: nowIso },
  ];

  return {
    categories,
    products,
    customers,
    employees,
    attendance,
    advances,
    invoices,
    transactions,
    alerts,
    deliveryZones,
    couriers,
  };
}
