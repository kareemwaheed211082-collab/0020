export type CustomerType = 'retail' | 'wholesale';
export type ProductUnitType = 'cm' | 'paper' | 'piece' | 'meter';
export type NavSection =
  | 'invoice'
  | 'invoices'
  | 'delivery'
  | 'accounts'
  | 'products'
  | 'customers'
  | 'employees'
  | 'appearance';

export interface Category {
  id: string;
  name: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  unitType: ProductUnitType;
  defaultSize?: string;
  widthCm?: number;
  heightCm?: number;
  retailPrice: number;
  wholesalePrice: number;
  notes?: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  type: CustomerType;
  invoiceCount: number;
  debt: number;
  totalSpent: number;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NumberedCustomer extends Customer {
  orderNumber: number;
}

export interface InvoiceItem {
  id: string;
  productId?: string;
  name: string;
  size?: string;
  widthCm?: number;
  heightCm?: number;
  unitPrice: number;
  quantity: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerType: CustomerType;
  sellerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  hasDelivery?: boolean;
  deliveryZoneId?: string;
  deliveryZoneName?: string;
  deliveryFee?: number;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  total: number;
  paid: number;
  remaining: number;
  dateStr: string;
  notes?: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  price: number;
  notes?: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Courier {
  id: string;
  name: string;
  phone: string;
  notes?: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string;
  dateStr: string;
  referenceId?: string;
  ownerId?: string;
  createdAt?: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  phone: string;
  monthlySalary: number;
  shiftStart: string; // HH:MM
  shiftEnd: string;   // HH:MM
  workHoursPerDay: number;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  dateStr: string;
  checkIn: string;
  checkOut: string;
  lateMinutes: number;
  halfDayPenalty: boolean;
  status: 'present' | 'late' | 'absent';
  notes?: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SalaryAdvance {
  id: string;
  employeeId: string;
  employeeName: string;
  amount: number;
  dateStr: string;
  monthKey: string;
  reason: string;
  ownerId?: string;
  createdAt?: string;
}

export type AlertType = 'attendance' | 'advance' | 'expense' | 'income';

export interface AlertEvent {
  id: string;
  title: string;
  message: string;
  alertType: AlertType;
  dateStr: string;
  seen?: boolean;
  seenAt?: string;
  ownerId?: string;
  createdAt?: string;
}

export type InvoiceSectionId = 'header' | 'customer' | 'items' | 'totals' | 'footer';

export interface InvoiceDesignConfig {
  showLogo: boolean;
  logoPosition: 'right' | 'center' | 'left';
  logoSize: number;
  headerBg: string;
  headerTextColor: string;
  accentColor: string;
  tableHeaderBg: string;
  tableBorderColor: string;
  bodyTextColor: string;
  pageBgColor: string;
  showSeller: boolean;
  showCustomerPhone: boolean;
  showCustomerAddress: boolean;
  showNotes: boolean;
  showSignature: boolean;
  shopTitle: string;
  shopSubtitle: string;
  shopPhone: string;
  shopAddress: string;
  footerNote: string;
  paddingMm: number;
  fontSizePx: number;
  sectionOrder: InvoiceSectionId[];
  whatsappMessageTemplate?: string;
}

export interface ThemeSettings {
  darkMode: boolean;
  sidebarPosition: 'right' | 'left';
  textAlign: 'right' | 'center' | 'left';
  fontSize: number;
  iconSize: number;
  accentColor: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  iconColor: string;
  sidebarColor: string;
  soundAlerts: boolean;
  browserAlerts: boolean;
  invoiceConfig: InvoiceDesignConfig;
}
