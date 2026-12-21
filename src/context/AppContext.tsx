import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import type {
  AlertEvent,
  AlertType,
  AttendanceRecord,
  Category,
  Courier,
  Customer,
  CustomerType,
  DeliveryZone,
  Employee,
  Invoice,
  NavSection,
  NumberedCustomer,
  Product,
  SalaryAdvance,
  ThemeSettings,
  Transaction,
} from '../types';
import {
  buildDeterministicInvoiceId,
  buildInvoiceDataFingerprint,
  buildInvoicePaymentTxId,
  calculateLateMinutes,
  deduplicateInvoices,
  deduplicateTransactions,
  findDuplicateInvoice,
  findUnlinkedPaidInvoices,
  generateId,
  getCurrentTimeHHMM,
  getLocalDateStr,
  getMonthKey,
  isFriday,
  isHalfDayPenalty,
  sanitizeInvoiceItems,
  sortAndNumberCustomers,
} from '../utils/calculations';
import {
  normalizeNameKey,
  planCustomerImport,
  planProductImport,
  planZoneImport,
  type ImportMode,
  type ParsedCustomerRow,
  type ParsedProductRow,
  type ParsedZoneRow,
} from '../utils/excelParsers';
import {
  consumeQueuedSeenAlertIds,
  sendBrowserNotification,
} from '../utils/notifications';
import {
  loadAlarmSettings,
  normalizeAlarmSettings,
  releaseWakeLock,
  requestWakeLock,
  saveAlarmSettings,
  sendBackgroundPushNotification,
  shouldAutoDismissBanner,
  startRepeatingAlarm,
  stopRepeatingAlarm,
  subscribeRingingAlarms,
  unlockAlarmAudio,
  verifyBackgroundPushChannel,
  type AlarmSettings,
  type PushChannelVerifyResult,
  type PushDeliveryResult,
} from '../utils/alarmEngine';
import {
  buildDynamicPrintPageCss,
  DEFAULT_APP_LAYOUT,
  DEFAULT_INVOICE_STUDIO,
  loadAppLayoutConfig,
  loadInvoiceStudioConfig,
  normalizeAppLayoutConfig,
  normalizeInvoiceStudioConfig,
  saveAppLayoutConfig,
  saveInvoiceStudioConfig,
  type AppLayoutConfig,
  type InvoiceStudioConfig,
} from '../utils/designSettings';
import {
  createSeedData,
  DARK_THEME_DEFAULTS,
  DEFAULT_INVOICE_CONFIG,
  DEFAULT_THEME_SETTINGS,
  LIGHT_THEME_DEFAULTS,
} from '../utils/seedData';

const STORAGE_KEY = 'kareem_print_app_state_v1';

interface PersistedState {
  categories: Category[];
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  transactions: Transaction[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  advances: SalaryAdvance[];
  alerts: AlertEvent[];
  deliveryZones: DeliveryZone[];
  couriers: Courier[];
  theme: ThemeSettings;
  nextInvoiceSeq: number;
}

function loadLocalState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const seed = createSeedData();
      return {
        categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
        products: Array.isArray(parsed.products) ? parsed.products : seed.products,
        customers: Array.isArray(parsed.customers) ? parsed.customers : seed.customers,
        invoices: deduplicateInvoices(Array.isArray(parsed.invoices) ? parsed.invoices : seed.invoices).unique,
        transactions: deduplicateTransactions(Array.isArray(parsed.transactions) ? parsed.transactions : seed.transactions).unique,
        employees: Array.isArray(parsed.employees) ? parsed.employees : seed.employees,
        attendance: Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance,
        advances: Array.isArray(parsed.advances) ? parsed.advances : seed.advances,
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts : seed.alerts,
        deliveryZones: Array.isArray(parsed.deliveryZones) ? parsed.deliveryZones : seed.deliveryZones,
        couriers: Array.isArray(parsed.couriers) ? parsed.couriers : seed.couriers,
        theme: parsed.theme
          ? {
              ...DEFAULT_THEME_SETTINGS,
              ...parsed.theme,
              iconSize:
                typeof parsed.theme.iconSize === 'number'
                  ? parsed.theme.iconSize
                  : DEFAULT_THEME_SETTINGS.iconSize,
              invoiceConfig: {
                ...DEFAULT_INVOICE_CONFIG,
                ...(parsed.theme.invoiceConfig || {}),
                sectionOrder: Array.isArray(parsed.theme.invoiceConfig?.sectionOrder)
                  ? parsed.theme.invoiceConfig.sectionOrder
                  : [...DEFAULT_INVOICE_CONFIG.sectionOrder],
              },
            }
          : DEFAULT_THEME_SETTINGS,
        nextInvoiceSeq: typeof parsed.nextInvoiceSeq === 'number' ? parsed.nextInvoiceSeq : 1002,
      };
    }
  } catch {
    // Fall back to fresh seed data if storage is corrupted
  }
  const seed = createSeedData();
  return {
    ...seed,
    theme: DEFAULT_THEME_SETTINGS,
    nextInvoiceSeq: 1002,
  };
}

function timestampToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface SaveInvoicePayload {
  id?: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerType: CustomerType;
  sellerName: string;
  items: Invoice['items'];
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
}

export type SaveInvoiceResult =
  | { status: 'saved'; invoice: Invoice }
  | { status: 'duplicate'; existingInvoice: Invoice | null; reason: 'number' | 'content' | 'in_flight' };

export interface AppContextValue {
  // Navigation & Auth
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  newInvoiceRequestSeq: number;
  openNewInvoice: () => void;
  user: User | null;
  authReady: boolean;
  cloudSynced: boolean;
  syncBusy: boolean;
  lastSavedAt: string | null;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  uploadLocalToCloud: () => Promise<void>;
  saveAllNow: () => Promise<void>;

  // Live Clock
  now: Date;
  todayStr: string;
  monthKey: string;

  // Data
  categories: Category[];
  products: Product[];
  customers: NumberedCustomer[];
  invoices: Invoice[];
  transactions: Transaction[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  advances: SalaryAdvance[];
  alerts: AlertEvent[];
  deliveryZones: DeliveryZone[];
  couriers: Courier[];
  theme: ThemeSettings;
  nextInvoiceNumber: string;

  // Active high-alert banner
  activeBanner: AlertEvent | null;
  dismissBanner: () => void;

  // Quick Modals
  showQuickExpense: boolean;
  setShowQuickExpense: (v: boolean) => void;
  showQuickAdvance: boolean;
  setShowQuickAdvance: (v: boolean) => void;
  showQuickCheckOut: boolean;
  setShowQuickCheckOut: (v: boolean) => void;

  // Mutations — Products & Categories
  addCategory: (name: string) => Promise<void>;
  updateCategory: (id: string, name: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addProduct: (p: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, p: Partial<Omit<Product, 'id'>>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  importProducts: (
    rows: ParsedProductRow[],
    mode: ImportMode
  ) => Promise<{ created: number; updated: number; skipped: number; newCategories: number }>;

  // Mutations — Customers
  addCustomer: (c: Omit<Customer, 'id' | 'invoiceCount' | 'debt' | 'totalSpent'> & { debt?: number }) => Promise<Customer>;
  updateCustomer: (id: string, c: Partial<Omit<Customer, 'id'>>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  payCustomerDebt: (customerId: string, amount: number, note?: string) => Promise<void>;
  importCustomers: (
    rows: ParsedCustomerRow[],
    mode: ImportMode
  ) => Promise<{ created: number; updated: number; skipped: number }>;

  // Mutations — Invoices & Cashflow
  saveInvoice: (payload: SaveInvoicePayload) => Promise<SaveInvoiceResult>;
  deleteInvoice: (invoiceId: string) => Promise<void>;
  collectInvoiceRemaining: (invoiceId: string, amount?: number) => Promise<void>;
  linkInvoiceToAccounts: (invoiceId: string) => Promise<void>;
  duplicateRecordCount: number;
  cleanupDuplicateInvoices: () => Promise<{ removedInvoices: number; removedTransactions: number }>;
  openInvoiceId: string | null;
  openInvoiceInEditor: (invoiceId: string) => void;
  clearOpenInvoice: () => void;
  addTransaction: (t: { id?: string; type: 'income' | 'expense'; category: string; amount: number; description: string; dateStr?: string; referenceId?: string }) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  // Mutations — Delivery Zones & Couriers
  addDeliveryZone: (z: Omit<DeliveryZone, 'id'>) => Promise<void>;
  updateDeliveryZone: (id: string, z: Partial<Omit<DeliveryZone, 'id'>>) => Promise<void>;
  deleteDeliveryZone: (id: string) => Promise<void>;
  importDeliveryZones: (
    rows: ParsedZoneRow[],
    mode: ImportMode
  ) => Promise<{ created: number; updated: number; skipped: number }>;
  addCourier: (c: Omit<Courier, 'id'>) => Promise<void>;
  updateCourier: (id: string, c: Partial<Omit<Courier, 'id'>>) => Promise<void>;
  deleteCourier: (id: string) => Promise<void>;

  // Mutations — Employees, Attendance & Advances
  addEmployee: (e: Omit<Employee, 'id'>) => Promise<void>;
  updateEmployee: (id: string, e: Partial<Omit<Employee, 'id'>>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  recordCheckIn: (employeeId: string, customTime?: string, dateStr?: string, notes?: string) => Promise<boolean>;
  recordCheckOut: (attendanceId: string, customTime?: string) => Promise<void>;
  recordHistoricalAttendance: (payload: {
    employeeId: string;
    dateStr: string;
    status: 'present' | 'late' | 'absent';
    checkIn?: string;
    checkOut?: string;
    notes?: string;
  }) => Promise<boolean>;
  updateAttendanceRecord: (id: string, updates: { checkIn: string; checkOut: string; status: 'present' | 'late' | 'absent'; notes?: string }) => Promise<void>;
  deleteAttendanceRecord: (id: string) => Promise<void>;
  addAdvance: (payload: { employeeId: string; amount: number; reason: string; dateStr?: string; recordCashflow?: boolean }) => Promise<void>;
  deleteAdvance: (id: string) => Promise<void>;

  // Theme & Alerts
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  updateInvoiceConfig: (patch: Partial<ThemeSettings['invoiceConfig']>) => void;
  toggleDarkMode: () => void;
  resetTheme: () => void;
  triggerAlert: (title: string, message: string, alertType: AlertType, persistToCloud?: boolean) => Promise<void>;
  markAlertSeen: (id: string, seen?: boolean) => Promise<void>;
  markAllAlertsSeen: () => Promise<void>;
  unseenAlertsCount: number;

  // Persistent Repeating Alarm & Closed-App Push
  alarmSettings: AlarmSettings;
  updateAlarmSettings: (patch: Partial<AlarmSettings>) => void;
  ringingAlertIds: string[];
  isAlarmRinging: boolean;
  stopAlarm: (alertId?: string) => void;
  testContinuousAlarm: () => Promise<void>;
  sendTestBackgroundPush: () => Promise<PushDeliveryResult>;
  verifyPushChannel: (topic?: string) => Promise<PushChannelVerifyResult>;
  lastPushStatus: PushDeliveryResult | null;
  wakeLockActive: boolean;

  // Full Invoice Studio & App Layout Designer (device-local so rules & image limits stay safe)
  invoiceStudio: InvoiceStudioConfig;
  updateInvoiceStudio: (patch: Partial<InvoiceStudioConfig>) => void;
  resetInvoiceStudio: () => void;
  appLayout: AppLayoutConfig;
  updateAppLayout: (patch: Partial<AppLayoutConfig>) => void;
  resetAppLayout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialRef = useRef<PersistedState | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadLocalState();
  }
  const init = initialRef.current;

  const [activeSection, setActiveSection] = useState<NavSection>('accounts');
  const [newInvoiceRequestSeq, setNewInvoiceRequestSeq] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);

  const [now, setNow] = useState<Date>(() => new Date());
  const [categories, setCategories] = useState<Category[]>(init.categories);
  const [products, setProducts] = useState<Product[]>(init.products);
  const [rawCustomers, setRawCustomers] = useState<Customer[]>(init.customers);
  const [invoices, setInvoices] = useState<Invoice[]>(init.invoices);
  const [transactions, setTransactions] = useState<Transaction[]>(init.transactions);
  const [employees, setEmployees] = useState<Employee[]>(init.employees);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(init.attendance);
  const [advances, setAdvances] = useState<SalaryAdvance[]>(init.advances);
  const [alerts, setAlerts] = useState<AlertEvent[]>(init.alerts);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(init.deliveryZones);
  const [couriers, setCouriers] = useState<Courier[]>(init.couriers);
  const [theme, setTheme] = useState<ThemeSettings>(init.theme);
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState<number>(init.nextInvoiceSeq);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [activeBanner, setActiveBanner] = useState<AlertEvent | null>(null);
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [showQuickAdvance, setShowQuickAdvance] = useState(false);
  const [showQuickCheckOut, setShowQuickCheckOut] = useState(false);
  const [openInvoiceId, setOpenInvoiceId] = useState<string | null>(null);
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(() => loadAlarmSettings());
  const [lastPushStatus, setLastPushStatus] = useState<PushDeliveryResult | null>(null);
  const [invoiceStudio, setInvoiceStudio] = useState<InvoiceStudioConfig>(() =>
    loadInvoiceStudioConfig()
  );
  const [appLayout, setAppLayout] = useState<AppLayoutConfig>(() => loadAppLayoutConfig());
  const [ringingAlertIds, setRingingAlertIds] = useState<string[]>([]);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenAlertIdsRef = useRef<Set<string>>(new Set(init.alerts.map((a) => a.id)));
  const firstAlertSnapshotRef = useRef(true);
  const themeSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSyncedUidRef = useRef<string | null>(null);
  const cloudTxIdsRef = useRef<Set<string>>(new Set());
  const cloudAdvIdsRef = useRef<Set<string>>(new Set());
  const cloudInvIdsRef = useRef<Set<string>>(new Set());
  const cloudInvNumbersRef = useRef<Set<string>>(new Set());
  const cloudSnapshotsLoadedRef = useRef<{ invoices: boolean; transactions: boolean; advances: boolean }>({
    invoices: false,
    transactions: false,
    advances: false,
  });
  const [duplicateCleanupIds, setDuplicateCleanupIds] = useState<{
    invoiceIds: string[];
    txIds: string[];
  }>({ invoiceIds: [], txIds: [] });
  const [cloudSnapshotsReady, setCloudSnapshotsReady] = useState(false);
  const invoicesRef = useRef<Invoice[]>(init.invoices);
  const inFlightInvoiceKeysRef = useRef<Set<string>>(new Set());
  const alarmSettingsRef = useRef<AlarmSettings>(alarmSettings);

  useEffect(() => {
    alarmSettingsRef.current = alarmSettings;
    saveAlarmSettings(alarmSettings);
  }, [alarmSettings]);

  // Subscribe to active ringing alarm IDs
  useEffect(() => subscribeRingingAlarms(setRingingAlertIds), []);

  // Unlock Web Audio on first user interaction so loud alarms work reliably on phones
  useEffect(() => {
    const handleUnlock = () => unlockAlarmAudio();
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Manage optional Screen Wake Lock for always-on counter/shop phone
  useEffect(() => {
    let active = true;
    const syncWakeLock = async () => {
      if (alarmSettings.keepScreenAwake) {
        const ok = await requestWakeLock();
        if (active) setWakeLockActive(ok);
      } else {
        await releaseWakeLock();
        if (active) setWakeLockActive(false);
      }
    };
    void syncWakeLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && alarmSettingsRef.current.keepScreenAwake) {
        void requestWakeLock().then((ok) => {
          if (active) setWakeLockActive(ok);
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [alarmSettings.keepScreenAwake]);

  useEffect(() => {
    invoicesRef.current = invoices;
  }, [invoices]);

  const todayStr = getLocalDateStr(now);
  const monthKey = getMonthKey(now);

  // Real-time ticking clock + instant rollover refresh when returning from sleep/background
  useEffect(() => {
    const syncNow = () => setNow(new Date());
    const interval = setInterval(syncNow, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    window.addEventListener('focus', syncNow);
    window.addEventListener('online', syncNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncNow);
      window.removeEventListener('online', syncNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Persist invoice designer studio & app layout locally
  useEffect(() => {
    saveInvoiceStudioConfig(invoiceStudio);
    if (typeof document === 'undefined') return;
    let styleEl = document.getElementById('kp-dynamic-page-style') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'kp-dynamic-page-style';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildDynamicPrintPageCss(invoiceStudio);
  }, [invoiceStudio]);

  useEffect(() => {
    saveAppLayoutConfig(appLayout);
  }, [appLayout]);

  // Apply CSS custom properties and Tailwind dark class whenever theme or appLayout changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const fontFamilyCss =
      appLayout.fontFamily === 'system-ui'
        ? "system-ui, -apple-system, 'Cairo', sans-serif"
        : `'${appLayout.fontFamily}', 'Cairo', system-ui, sans-serif`;
    const shadowCss =
      appLayout.shadowStyle === 'none'
        ? 'none'
        : appLayout.shadowStyle === 'elevated'
        ? '0 10px 26px rgba(15, 23, 42, 0.12)'
        : '0 1px 3px rgba(15, 23, 42, 0.06)';

    root.style.setProperty('--kp-accent', theme.accentColor);
    root.style.setProperty('--kp-bg', theme.bgColor);
    root.style.setProperty('--kp-surface', theme.surfaceColor);
    root.style.setProperty('--kp-text', theme.textColor);
    root.style.setProperty('--kp-icon', theme.iconColor);
    root.style.setProperty('--kp-sidebar', theme.sidebarColor);
    root.style.setProperty('--kp-sidebar-text', appLayout.sidebarTextColor || theme.textColor);
    root.style.setProperty('--kp-border', appLayout.borderColor || (theme.darkMode ? '#1E293B' : '#E2E8F0'));
    root.style.setProperty('--kp-radius', `${appLayout.cardRadiusPx}px`);
    root.style.setProperty('--kp-shadow', shadowCss);
    root.style.setProperty('--kp-font-family', fontFamilyCss);
    root.style.setProperty('--kp-font-size', `${theme.fontSize}px`);
    root.style.setProperty('--kp-icon-size', `${theme.iconSize || 18}px`);
    root.style.setProperty('--kp-text-align', theme.textAlign);
    root.style.setProperty('--kp-success', appLayout.successColor || '#047857');
    root.style.setProperty('--kp-danger', appLayout.dangerColor || '#BE123C');
    root.style.setProperty('--kp-warning', appLayout.warningColor || '#B45309');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme.accentColor);
    }
  }, [theme, appLayout]);

  // Persist local snapshot for rock-solid offline stability
  useEffect(() => {
    try {
      const payload: PersistedState = {
        categories,
        products,
        customers: rawCustomers,
        invoices,
        transactions,
        employees,
        attendance,
        advances,
        alerts: alerts.slice(0, 50),
        deliveryZones,
        couriers,
        theme,
        nextInvoiceSeq,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    categories,
    products,
    rawCustomers,
    invoices,
    transactions,
    employees,
    attendance,
    advances,
    alerts,
    deliveryZones,
    couriers,
    theme,
    nextInvoiceSeq,
  ]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setCloudSynced(false);
        firstAlertSnapshotRef.current = true;
      }
    });
    return unsub;
  }, []);

  const showHighAlert = useCallback(
    (event: AlertEvent, options?: { skipBackgroundPush?: boolean }) => {
      const cfg = alarmSettingsRef.current;
      setActiveBanner(event);
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }

      if (shouldAutoDismissBanner(cfg.persistentAlarm)) {
        bannerTimerRef.current = setTimeout(() => {
          setActiveBanner(null);
        }, 12000);
      }

      startRepeatingAlarm(event.id, event.alertType, cfg, theme.soundAlerts);

      if (theme.browserAlerts) {
        void sendBrowserNotification(event.title, event.message, {
          alertId: event.id,
          alertType: event.alertType,
          strongVibration: cfg.strongVibration,
        });
      }

      if (!options?.skipBackgroundPush && cfg.backgroundPushEnabled && cfg.backgroundPushTopic) {
        void sendBackgroundPushNotification(cfg, event.title, event.message, event.alertType).then(
          (res) => setLastPushStatus(res)
        );
      }
    },
    [theme.soundAlerts, theme.browserAlerts]
  );

  const stopAlarm = useCallback((alertId?: string) => {
    stopRepeatingAlarm(alertId);
  }, []);

  const dismissBanner = useCallback(() => {
    setActiveBanner((cur) => {
      if (cur?.id) stopRepeatingAlarm(cur.id);
      return null;
    });
  }, []);

  const updateAlarmSettings = useCallback((patch: Partial<AlarmSettings>) => {
    setAlarmSettings((prev) => normalizeAlarmSettings({ ...prev, ...patch }));
  }, []);

  // Live Firestore real-time listeners when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    firstAlertSnapshotRef.current = true;

    const makeQuery = (colName: string, maxDocs = 120) =>
      query(
        collection(db, 'users', uid, colName),
        where('ownerId', '==', uid),
        limit(maxDocs)
      );

    const unsubs: Array<() => void> = [];

    const listen = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      maxDocs = 120,
      onData?: (items: T[]) => void
    ) => {
      const path = `users/${uid}/${colName}`;
      const unsub = onSnapshot(
        makeQuery(colName, maxDocs),
        (snap) => {
          const items = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: d.id,
              ...(raw.createdAt ? { createdAt: timestampToIso(raw.createdAt) } : {}),
              ...(raw.updatedAt ? { updatedAt: timestampToIso(raw.updatedAt) } : {}),
            } as unknown as T;
          });
          if (onData) {
            onData(items);
          } else if (items.length > 0 || cloudSynced) {
            setter(items);
          }
          setCloudSynced(true);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
      unsubs.push(unsub);
    };

    listen<Category>('categories', setCategories, 80, (items) => {
      if (items.length > 0) setCategories(items);
    });
    listen<Product>('products', setProducts, 200, (items) => {
      if (items.length > 0) setProducts(items);
    });
    listen<Customer>('customers', setRawCustomers, 200, (items) => {
      if (items.length > 0) setRawCustomers(items);
    });
    const markCloudColLoaded = (col: 'invoices' | 'transactions' | 'advances') => {
      cloudSnapshotsLoadedRef.current[col] = true;
      const st = cloudSnapshotsLoadedRef.current;
      if (st.invoices && st.transactions && st.advances) {
        setCloudSnapshotsReady(true);
      }
    };

    listen<Invoice>('invoices', setInvoices, 150, (items) => {
      cloudInvIdsRef.current = new Set(items.map((x) => x.id));
      cloudInvNumbersRef.current = new Set(
        items
          .map((x) => String(x.invoiceNumber || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const { unique, duplicateIds } = deduplicateInvoices(items);
      setDuplicateCleanupIds((prev) => ({ ...prev, invoiceIds: duplicateIds }));
      if (unique.length > 0) {
        invoicesRef.current = unique;
        setInvoices(unique);
      }
      markCloudColLoaded('invoices');
    });
    listen<Transaction>('transactions', setTransactions, 200, (items) => {
      cloudTxIdsRef.current = new Set(items.map((x) => x.id));
      const { unique, duplicateIds } = deduplicateTransactions(items);
      setDuplicateCleanupIds((prev) => ({ ...prev, txIds: duplicateIds }));
      if (unique.length > 0) {
        setTransactions(unique);
      }
      markCloudColLoaded('transactions');
    });
    listen<Employee>('employees', setEmployees, 60, (items) => {
      if (items.length > 0) setEmployees(items);
    });
    listen<AttendanceRecord>('attendance', setAttendance, 200, (items) => {
      if (items.length > 0) {
        items.sort((a, b) => (b.dateStr || '').localeCompare(a.dateStr || ''));
        setAttendance(items);
      }
    });
    listen<SalaryAdvance>('advances', setAdvances, 150, (items) => {
      cloudAdvIdsRef.current = new Set(items.map((x) => x.id));
      if (items.length > 0) {
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAdvances(items);
      }
      markCloudColLoaded('advances');
    });
    listen<AlertEvent>('alerts', setAlerts, 40, (items) => {
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      if (firstAlertSnapshotRef.current) {
        firstAlertSnapshotRef.current = false;
        items.forEach((a) => seenAlertIdsRef.current.add(a.id));
      } else {
        for (const a of items) {
          if (!seenAlertIdsRef.current.has(a.id)) {
            seenAlertIdsRef.current.add(a.id);
            showHighAlert(a, { skipBackgroundPush: true });
          }
        }
      }
      if (items.length > 0) setAlerts(items);
    });
    listen<DeliveryZone>('deliveryZones', setDeliveryZones, 120, (items) => {
      if (items.length > 0) setDeliveryZones(items);
    });
    listen<Courier>('couriers', setCouriers, 80, (items) => {
      if (items.length > 0) setCouriers(items);
    });

    // Settings listener
    const settingsPath = `users/${uid}/settings`;
    const unsubSettings = onSnapshot(
      doc(db, settingsPath, 'main'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<ThemeSettings>;
          setTheme((prev) => ({
            ...prev,
            ...d,
            invoiceConfig: {
              ...prev.invoiceConfig,
              ...(d.invoiceConfig || {}),
            },
          }));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `${settingsPath}/main`);
      }
    );
    unsubs.push(unsubSettings);

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, showHighAlert, cloudSynced]);

  const customers = useMemo(
    () => sortAndNumberCustomers(rawCustomers),
    [rawCustomers]
  );

  const nextInvoiceNumber = useMemo(() => {
    const maxFromInvoices = invoices.reduce((max, inv) => {
      const digits = Number(String(inv.invoiceNumber || '').replace(/\D/g, ''));
      return Number.isFinite(digits) && digits > max ? digits : max;
    }, 1000);
    return `KP-${Math.max(nextInvoiceSeq, maxFromInvoices + 1)}`;
  }, [nextInvoiceSeq, invoices]);

  const markAlertSeen = useCallback(async (id: string, seen = true) => {
    const seenAt = seen ? new Date().toISOString() : '';
    if (seen) {
      stopRepeatingAlarm(id);
    }
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, seen, seenAt: seen ? seenAt : undefined } : a))
    );
    setActiveBanner((cur) => (cur && cur.id === id && seen ? null : cur));

    const ownerId = auth.currentUser?.uid;
    if (ownerId && id && !id.startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'alerts', id), {
          seen,
          seenAt,
        });
      } catch {
        // Alert might be local-only (e.g., test alert or auth notice)
      }
    }
  }, []);

  const markAllAlertsSeen = useCallback(async () => {
    stopRepeatingAlarm();
    const seenAt = new Date().toISOString();
    const unseenIds = alerts.filter((a) => !a.seen).map((a) => a.id);
    setAlerts((prev) => prev.map((a) => (a.seen ? a : { ...a, seen: true, seenAt })));
    setActiveBanner(null);
    if (unseenIds.length === 0) return;

    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      const batch = writeBatch(db);
      unseenIds.slice(0, 40).forEach((id) => {
        batch.update(doc(db, 'users', ownerId, 'alerts', id), { seen: true, seenAt });
      });
      try {
        await batch.commit();
      } catch {
        // Some alerts may be local-only; local state is already marked seen
      }
    }
  }, [alerts]);

  // Listen to Service Worker interactive notification clicks (from phone lock screen / OS tray)
  useEffect(() => {
    const syncQueued = async () => {
      const ids = await consumeQueuedSeenAlertIds();
      if (ids.length > 0) {
        for (const id of ids) {
          void markAlertSeen(id, true);
        }
      }
    };
    void syncQueued();

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; alertId?: string } | undefined;
      if (!data?.type) return;
      if (data.type === 'STOP_ALARM') {
        stopRepeatingAlarm(data.alertId || undefined);
      } else if (data.type === 'ALERT_MARK_SEEN' && data.alertId) {
        void markAlertSeen(data.alertId, true);
      } else if (data.type === 'ALERT_OPENED' && data.alertId) {
        const found = alerts.find((a) => a.id === data.alertId);
        if (found) setActiveBanner(found);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, [markAlertSeen, alerts]);

  const unseenAlertsCount = useMemo(
    () => alerts.filter((a) => !a.seen).length,
    [alerts]
  );

  const triggerAlert = useCallback(
    async (title: string, message: string, alertType: AlertType, persistToCloud = true) => {
      const id = generateId('al');
      const nowIso = new Date().toISOString();
      const event: AlertEvent = {
        id,
        title,
        message,
        alertType,
        dateStr: getLocalDateStr(),
        seen: false,
        createdAt: nowIso,
      };
      seenAlertIdsRef.current.add(id);
      setAlerts((prev) => [event, ...prev].slice(0, 50));
      showHighAlert(event);

      if (persistToCloud && auth.currentUser?.uid) {
        const ownerId = auth.currentUser.uid;
        const path = `users/${ownerId}/alerts/${id}`;
        try {
          await setDoc(doc(db, 'users', ownerId, 'alerts', id), {
            title: title.slice(0, 150),
            message: message.slice(0, 400),
            alertType,
            dateStr: event.dateStr,
            seen: false,
            seenAt: '',
            ownerId,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
    },
    [showHighAlert]
  );

  const testContinuousAlarm = useCallback(async () => {
    unlockAlarmAudio();
    await triggerAlert(
      'اختبار الرنين والاهتزاز المستمر',
      'سيستمر الصوت والاهتزاز دون توقف حتى تضغط «إيقاف الصوت (شوفتها)».',
      'attendance',
      false
    );
  }, [triggerAlert]);

  const sendTestBackgroundPush = useCallback(async () => {
    const result = await sendBackgroundPushNotification(
      alarmSettingsRef.current,
      'اختبار إشعار مطبعة كريم',
      'إذا وصلك هذا الإشعار والتطبيق مغلق فالإعدادات تعمل بنجاح ✓',
      'attendance'
    );
    setLastPushStatus(result);
    return result;
  }, []);

  const verifyPushChannel = useCallback(async (topic?: string) => {
    const target = topic ?? alarmSettingsRef.current.backgroundPushTopic;
    return verifyBackgroundPushChannel(target);
  }, []);

  const openNewInvoice = useCallback(() => {
    setOpenInvoiceId(null);
    setActiveSection('invoice');
    setNewInvoiceRequestSeq((prev) => prev + 1);
  }, []);

  const signInCloud = useCallback(async () => {
    setSyncBusy(true);
    try {
      await signInWithGoogle();
      void triggerAlert('تم ربط السحابة', 'تم تسجيل الدخول بنجاح وتفعيل المزامنة السحابية.', 'income', false);
    } catch (error) {
      console.error('Google sign-in failed:', error);
      void triggerAlert('تعذر تسجيل الدخول', 'يرجى المحاولة مرة أخرى والسماح بفتح نافذة Google.', 'expense', false);
    } finally {
      setSyncBusy(false);
    }
  }, [triggerAlert]);

  const signOutCloud = useCallback(async () => {
    await signOutUser();
    setCloudSynced(false);
  }, []);

  const uploadLocalToCloud = useCallback(async (silent = false) => {
    const ownerId = auth.currentUser?.uid;
    if (!ownerId) return;
    setSyncBusy(true);
    try {
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      categories.forEach((c) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'categories', c.id),
            {
              name: c.name.slice(0, 100),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      products.forEach((p) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'products', p.id),
            {
              name: p.name.slice(0, 150),
              categoryId: p.categoryId,
              unitType: p.unitType,
              ...(p.defaultSize ? { defaultSize: p.defaultSize.slice(0, 60) } : {}),
              ...(typeof p.widthCm === 'number' ? { widthCm: p.widthCm } : {}),
              ...(typeof p.heightCm === 'number' ? { heightCm: p.heightCm } : {}),
              retailPrice: p.retailPrice,
              wholesalePrice: p.wholesalePrice,
              ...(p.notes ? { notes: p.notes.slice(0, 300) } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      rawCustomers.forEach((c) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'customers', c.id),
            {
              name: c.name.slice(0, 150),
              phone: (c.phone || '').slice(0, 40),
              address: (c.address || '').slice(0, 300),
              type: c.type,
              invoiceCount: c.invoiceCount,
              debt: c.debt,
              totalSpent: c.totalSpent,
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      employees.forEach((e) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'employees', e.id),
            {
              name: e.name.slice(0, 150),
              role: (e.role || '').slice(0, 100),
              phone: (e.phone || '').slice(0, 40),
              monthlySalary: e.monthlySalary,
              shiftStart: e.shiftStart,
              shiftEnd: e.shiftEnd,
              workHoursPerDay: e.workHoursPerDay,
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      deliveryZones.forEach((z) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'deliveryZones', z.id),
            {
              name: z.name.slice(0, 120),
              price: Math.max(0, Number(z.price) || 0),
              ...(z.notes ? { notes: z.notes.slice(0, 300) } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      couriers.forEach((c) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'couriers', c.id),
            {
              name: c.name.slice(0, 120),
              phone: (c.phone || '').slice(0, 40),
              ...(c.notes ? { notes: c.notes.slice(0, 300) } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      attendance.slice(0, 80).forEach((a) => {
        ops.push((b) =>
          b.set(
            doc(db, 'users', ownerId, 'attendance', a.id),
            {
              employeeId: a.employeeId,
              employeeName: a.employeeName.slice(0, 150),
              dateStr: a.dateStr,
              checkIn: a.checkIn || '',
              checkOut: a.checkOut || '',
              lateMinutes: Math.max(0, Number(a.lateMinutes) || 0),
              halfDayPenalty: Boolean(a.halfDayPenalty),
              status: a.status,
              ...(a.notes ? { notes: a.notes.slice(0, 300) } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
      });
      // Only upload new immutable advances & transactions (Firestore rules forbid updates on them)
      advances.slice(0, 60).forEach((adv) => {
        if (cloudAdvIdsRef.current.has(adv.id)) return;
        ops.push((b) =>
          b.set(doc(db, 'users', ownerId, 'advances', adv.id), {
            employeeId: adv.employeeId,
            employeeName: adv.employeeName.slice(0, 150),
            amount: Math.max(0.01, Number(adv.amount) || 0.01),
            dateStr: adv.dateStr,
            monthKey: adv.monthKey,
            ...(adv.reason ? { reason: adv.reason.slice(0, 300) } : {}),
            ownerId,
            createdAt: serverTimestamp(),
          })
        );
      });
      const seedTxIds = new Set(['tx-1', 'tx-2', 'tx-3', 'tx-4']);
      const cloudHasInvoices = cloudInvIdsRef.current.size > 0;
      const cloudHasTxs = cloudTxIdsRef.current.size > 0;

      // Only upload genuinely new invoices (never re-create or overwrite existing cloud invoices with createdAt)
      deduplicateInvoices(invoices).unique.slice(0, 60).forEach((inv) => {
        const cleanItems = sanitizeInvoiceItems(inv.items.slice(0, 50));
        if (cleanItems.length === 0) return;
        const numKey = String(inv.invoiceNumber || '').trim().toLowerCase();
        if (cloudHasInvoices && inv.id === 'inv-1001') return;
        if (cloudInvIdsRef.current.has(inv.id)) return;
        if (numKey && cloudInvNumbersRef.current.has(numKey)) return;
        const targetInvId = buildDeterministicInvoiceId(inv.invoiceNumber, inv.id);
        if (cloudInvIdsRef.current.has(targetInvId)) return;

        cloudInvIdsRef.current.add(targetInvId);
        if (numKey) cloudInvNumbersRef.current.add(numKey);
        ops.push((b) =>
          b.set(doc(db, 'users', ownerId, 'invoices', targetInvId), {
            invoiceNumber: inv.invoiceNumber.slice(0, 60),
            customerId: inv.customerId,
            customerName: inv.customerName.slice(0, 150),
            customerPhone: (inv.customerPhone || '').slice(0, 40),
            customerAddress: (inv.customerAddress || '').slice(0, 300),
            customerType: inv.customerType,
            sellerName: (inv.sellerName || '').slice(0, 120),
            items: cleanItems,
            subtotal: inv.subtotal,
            discount: inv.discount,
            ...(inv.hasDelivery !== undefined ? { hasDelivery: Boolean(inv.hasDelivery) } : {}),
            ...(inv.deliveryZoneId ? { deliveryZoneId: inv.deliveryZoneId.slice(0, 128) } : {}),
            ...(inv.deliveryZoneName ? { deliveryZoneName: inv.deliveryZoneName.slice(0, 120) } : {}),
            ...(typeof inv.deliveryFee === 'number' ? { deliveryFee: inv.deliveryFee } : {}),
            ...(inv.courierId ? { courierId: inv.courierId.slice(0, 128) } : {}),
            ...(inv.courierName ? { courierName: inv.courierName.slice(0, 120) } : {}),
            ...(inv.courierPhone ? { courierPhone: inv.courierPhone.slice(0, 40) } : {}),
            total: inv.total,
            paid: inv.paid,
            remaining: inv.remaining,
            dateStr: inv.dateStr,
            notes: (inv.notes || '').slice(0, 500),
            ownerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      });
      deduplicateTransactions(transactions).unique.slice(0, 80).forEach((t) => {
        if (cloudHasTxs && seedTxIds.has(t.id)) return;
        if (cloudTxIdsRef.current.has(t.id)) return;
        cloudTxIdsRef.current.add(t.id);
        ops.push((b) =>
          b.set(doc(db, 'users', ownerId, 'transactions', t.id), {
            type: t.type,
            category: t.category.slice(0, 80),
            amount: Math.max(0.01, t.amount),
            description: (t.description || '').slice(0, 300),
            dateStr: t.dateStr,
            ...(t.referenceId ? { referenceId: t.referenceId.slice(0, 128) } : {}),
            ownerId,
            createdAt: serverTimestamp(),
          })
        );
      });
      ops.push((b) =>
        b.set(
          doc(db, 'users', ownerId, 'settings', 'main'),
          {
            ...theme,
            ownerId,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        )
      );

      // Commit in safe chunks (Firestore max 500 ops per batch)
      for (let i = 0; i < ops.length; i += 400) {
        const chunkBatch = writeBatch(db);
        ops.slice(i, i + 400).forEach((fn) => fn(chunkBatch));
        await chunkBatch.commit();
      }
      setLastSavedAt(new Date().toISOString());
      if (!silent) {
        void triggerAlert('تم حفظ ومزامنة البيانات', 'تم حفظ كل التعديلات محلياً وعلى السحابة تلقائياً.', 'income', false);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${ownerId}/batch-sync`);
    } finally {
      setSyncBusy(false);
    }
  }, [
    categories,
    products,
    rawCustomers,
    employees,
    deliveryZones,
    couriers,
    attendance,
    advances,
    invoices,
    transactions,
    theme,
    triggerAlert,
  ]);

  // Reset cloud caches when auth account changes so stale IDs never leak across sessions
  useEffect(() => {
    if (!authReady || !uid) {
      autoSyncedUidRef.current = null;
      cloudInvIdsRef.current = new Set();
      cloudInvNumbersRef.current = new Set();
      cloudTxIdsRef.current = new Set();
      cloudAdvIdsRef.current = new Set();
      cloudSnapshotsLoadedRef.current = { invoices: false, transactions: false, advances: false };
      setCloudSnapshotsReady(false);
      setDuplicateCleanupIds({ invoiceIds: [], txIds: [] });
      return;
    }
    if (!cloudSnapshotsReady) return;
    if (autoSyncedUidRef.current === uid) return;
    autoSyncedUidRef.current = uid;
    void uploadLocalToCloud(true);
  }, [authReady, uid, cloudSnapshotsReady, uploadLocalToCloud]);

  // Fixed Top-Bar "حفظ" button — immediately saves everything locally & syncs to cloud if signed in
  const saveAllNow = useCallback(async () => {
    try {
      const payload: PersistedState = {
        categories,
        products,
        customers: rawCustomers,
        invoices,
        transactions,
        employees,
        attendance,
        advances,
        alerts: alerts.slice(0, 50),
        deliveryZones,
        couriers,
        theme,
        nextInvoiceSeq,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }

    if (themeSaveTimerRef.current) {
      clearTimeout(themeSaveTimerRef.current);
      themeSaveTimerRef.current = null;
    }

    if (auth.currentUser?.uid) {
      await uploadLocalToCloud(true);
    }
    setLastSavedAt(new Date().toISOString());
  }, [
    categories,
    products,
    rawCustomers,
    invoices,
    transactions,
    employees,
    attendance,
    advances,
    alerts,
    deliveryZones,
    couriers,
    theme,
    nextInvoiceSeq,
    uploadLocalToCloud,
  ]);

  // --- Categories ---
  const addCategory = useCallback(async (name: string) => {
    const clean = name.trim().slice(0, 100);
    if (!clean) return;
    const id = generateId('cat');
    const nowIso = new Date().toISOString();
    setCategories((prev) => [...prev, { id, name: clean, createdAt: nowIso, updatedAt: nowIso }]);
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await setDoc(doc(db, 'users', ownerId, 'categories', id), {
          name: clean,
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/categories/${id}`);
      }
    }
  }, []);

  const updateCategory = useCallback(async (id: string, name: string) => {
    const clean = name.trim().slice(0, 100);
    if (!clean) return;
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name: clean, updatedAt: new Date().toISOString() } : c)));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'categories', id), {
          name: clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/categories/${id}`);
      }
    }
  }, []);

  const deleteCategory = useCallback(async (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'categories', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/categories/${id}`);
      }
    }
  }, []);

  // --- Products ---
  const addProduct = useCallback(async (p: Omit<Product, 'id'>) => {
    const id = generateId('prod');
    const nowIso = new Date().toISOString();
    const record: Product = { ...p, id, createdAt: nowIso, updatedAt: nowIso };
    setProducts((prev) => [record, ...prev]);
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await setDoc(doc(db, 'users', ownerId, 'products', id), {
          name: p.name.slice(0, 150),
          categoryId: p.categoryId,
          unitType: p.unitType,
          ...(p.defaultSize ? { defaultSize: p.defaultSize.slice(0, 60) } : {}),
          ...(typeof p.widthCm === 'number' ? { widthCm: p.widthCm } : {}),
          ...(typeof p.heightCm === 'number' ? { heightCm: p.heightCm } : {}),
          retailPrice: Math.max(0, Number(p.retailPrice) || 0),
          wholesalePrice: Math.max(0, Number(p.wholesalePrice) || 0),
          ...(p.notes ? { notes: p.notes.slice(0, 300) } : {}),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/products/${id}`);
      }
    }
  }, []);

  const updateProduct = useCallback(async (id: string, p: Partial<Omit<Product, 'id'>>) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...p, updatedAt: new Date().toISOString() } : item))
    );
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'products', id), {
          ...p,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/products/${id}`);
      }
    }
  }, []);

  const deleteProduct = useCallback(async (id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'products', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/products/${id}`);
      }
    }
  }, []);

  // --- Customers ---
  const addCustomer = useCallback(
    async (c: Omit<Customer, 'id' | 'invoiceCount' | 'debt' | 'totalSpent'> & { debt?: number }) => {
      const id = generateId('cust');
      const nowIso = new Date().toISOString();
      const record: Customer = {
        id,
        name: c.name.trim().slice(0, 150),
        phone: (c.phone || '').trim().slice(0, 40),
        address: (c.address || '').trim().slice(0, 300),
        type: c.type,
        invoiceCount: 0,
        debt: Math.max(0, Number(c.debt) || 0),
        totalSpent: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setRawCustomers((prev) => [...prev, record]);
      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'customers', id), {
            name: record.name,
            phone: record.phone,
            address: record.address,
            type: record.type,
            invoiceCount: 0,
            debt: record.debt,
            totalSpent: 0,
            ownerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/customers/${id}`);
        }
      }
      return record;
    },
    []
  );

  const updateCustomer = useCallback(async (id: string, c: Partial<Omit<Customer, 'id'>>) => {
    setRawCustomers((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...c, updatedAt: new Date().toISOString() } : item))
    );
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'customers', id), {
          ...c,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/customers/${id}`);
      }
    }
  }, []);

  const deleteCustomer = useCallback(async (id: string) => {
    setRawCustomers((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'customers', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/customers/${id}`);
      }
    }
  }, []);

  const addTransaction = useCallback(
    async (t: {
      id?: string;
      type: 'income' | 'expense';
      category: string;
      amount: number;
      description: string;
      dateStr?: string;
      referenceId?: string;
    }) => {
      const amount = Math.round(Math.max(0, Number(t.amount) || 0) * 100) / 100;
      if (amount <= 0) return;
      const id = t.id || generateId('tx');
      const dateStr = t.dateStr || getLocalDateStr();
      const nowIso = new Date().toISOString();
      const record: Transaction = {
        id,
        type: t.type,
        category: t.category.slice(0, 80),
        amount,
        description: t.description.slice(0, 300),
        dateStr,
        ...(t.referenceId ? { referenceId: t.referenceId.slice(0, 128) } : {}),
        createdAt: nowIso,
      };
      setTransactions((prev) => deduplicateTransactions([record, ...prev.filter((x) => x.id !== id)]).unique);
      cloudTxIdsRef.current.add(id);
      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'transactions', id), {
            type: record.type,
            category: record.category,
            amount: record.amount,
            description: record.description,
            dateStr: record.dateStr,
            ...(record.referenceId ? { referenceId: record.referenceId } : {}),
            ownerId,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          console.error('Failed to persist transaction to cloud:', error);
        }
      }
      await triggerAlert(
        t.type === 'income' ? 'دخول نقدية للخزنة' : 'خروج نقدية من الخزنة',
        `${t.category}: ${amount} ج.م — ${t.description || 'بدون تفاصيل'}`,
        t.type === 'income' ? 'income' : 'expense'
      );
    },
    [triggerAlert]
  );

  const deleteTransaction = useCallback(async (id: string) => {
    setTransactions((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'transactions', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/transactions/${id}`);
      }
    }
  }, []);

  const payCustomerDebt = useCallback(
    async (customerId: string, amount: number, note?: string) => {
      const target = rawCustomers.find((c) => c.id === customerId);
      if (!target) return;
      const safeAmount = Math.min(target.debt, Math.max(0, Number(amount) || 0));
      if (safeAmount <= 0) return;

      const newDebt = Math.max(0, Math.round((target.debt - safeAmount) * 100) / 100);
      await updateCustomer(customerId, { debt: newDebt });
      await addTransaction({
        type: 'income',
        category: 'سداد مديونية',
        amount: safeAmount,
        description: `سداد مديونية من العميل ${target.name}${note ? ` - ${note}` : ''}`,
      });
    },
    [rawCustomers, updateCustomer, addTransaction]
  );

  // --- Save Invoice (strict duplicate prevention + auto-creates/updates customer + debt + income!) ---
  const saveInvoice = useCallback(
    async (payload: SaveInvoicePayload): Promise<SaveInvoiceResult> => {
      const cleanName = payload.customerName.trim() || 'عميل نقدي';
      const cleanInvoiceNumber = payload.invoiceNumber.trim();
      const cleanItems = sanitizeInvoiceItems(payload.items.slice(0, 50));
      const cleanDeliveryFee = payload.hasDelivery ? Math.max(0, Number(payload.deliveryFee) || 0) : 0;

      const candidateSigInput = {
        customerName: cleanName,
        customerPhone: payload.customerPhone.trim(),
        customerType: payload.customerType,
        dateStr: payload.dateStr,
        discount: payload.discount,
        hasDelivery: Boolean(payload.hasDelivery),
        deliveryFee: cleanDeliveryFee,
        total: payload.total,
        paid: payload.paid,
        items: cleanItems,
      };

      const invId = payload.id || buildDeterministicInvoiceId(cleanInvoiceNumber);
      const idLockKey = `id:${invId}`;
      const numLockKey = `num:${cleanInvoiceNumber.toLowerCase()}`;
      const contentLockKey = `sig:${buildInvoiceDataFingerprint(candidateSigInput)}`;

      if (
        inFlightInvoiceKeysRef.current.has(idLockKey) ||
        (cleanInvoiceNumber && inFlightInvoiceKeysRef.current.has(numLockKey)) ||
        inFlightInvoiceKeysRef.current.has(contentLockKey)
      ) {
        return { status: 'duplicate', existingInvoice: null, reason: 'in_flight' };
      }

      const duplicate = findDuplicateInvoice(invoicesRef.current, {
        ...candidateSigInput,
        invoiceNumber: cleanInvoiceNumber,
      });

      if (duplicate) {
        const dupMsg =
          duplicate.reason === 'number'
            ? `رقم الفاتورة (${cleanInvoiceNumber}) مسجل مسبقاً — لم يتم حفظها مرتين.`
            : `هذه الفاتورة مسجلة بالفعل بنفس البيانات برقم (${duplicate.invoice.invoiceNumber}) — لم يتم حفظها مرتين.`;
        void triggerAlert('منع تكرار الفاتورة', dupMsg, 'expense', false);
        return {
          status: 'duplicate',
          existingInvoice: duplicate.invoice,
          reason: duplicate.reason,
        };
      }

      inFlightInvoiceKeysRef.current.add(idLockKey);
      if (cleanInvoiceNumber) inFlightInvoiceKeysRef.current.add(numLockKey);
      inFlightInvoiceKeysRef.current.add(contentLockKey);

      try {
        const ownerId = auth.currentUser?.uid;

        // Cross-device / cross-tab cloud guard: never create a second document for the same invoiceNumber
        if (ownerId) {
          try {
            const existingSnap = await getDoc(doc(db, 'users', ownerId, 'invoices', invId));
            if (existingSnap.exists()) {
              const raw = existingSnap.data();
              const existingInv = {
                ...raw,
                id: existingSnap.id,
                ...(raw.createdAt ? { createdAt: timestampToIso(raw.createdAt) } : {}),
                ...(raw.updatedAt ? { updatedAt: timestampToIso(raw.updatedAt) } : {}),
              } as Invoice;
              cloudInvIdsRef.current.add(existingSnap.id);
              if (cleanInvoiceNumber) cloudInvNumbersRef.current.add(cleanInvoiceNumber.toLowerCase());
              setInvoices((prev) => {
                const next = deduplicateInvoices([existingInv, ...prev]).unique;
                invoicesRef.current = next;
                return next;
              });
              void triggerAlert(
                'منع تكرار الفاتورة',
                `رقم الفاتورة (${cleanInvoiceNumber}) محفوظ بالفعل على السحابة — لم يتم حفظها مرتين.`,
                'expense',
                false
              );
              return { status: 'duplicate', existingInvoice: existingInv, reason: 'number' };
            }
          } catch {
            // Proceed offline/gracefully if transient read fails; deterministic doc ID still protects cloud
          }
        }

        const nowIso = new Date().toISOString();
        const paymentTxId = buildInvoicePaymentTxId(invId);

        const invoiceRecord: Invoice = {
          id: invId,
          invoiceNumber: cleanInvoiceNumber,
          customerId: '',
          customerName: cleanName,
          customerPhone: payload.customerPhone.trim(),
          customerAddress: payload.customerAddress.trim(),
          customerType: payload.customerType,
          sellerName: payload.sellerName.trim(),
          items: cleanItems,
          subtotal: payload.subtotal,
          discount: payload.discount,
          hasDelivery: Boolean(payload.hasDelivery),
          deliveryZoneId: payload.deliveryZoneId || '',
          deliveryZoneName: payload.deliveryZoneName || '',
          deliveryFee: cleanDeliveryFee,
          courierId: payload.courierId || '',
          courierName: payload.courierName || '',
          courierPhone: payload.courierPhone || '',
          total: payload.total,
          paid: payload.paid,
          remaining: payload.remaining,
          dateStr: payload.dateStr,
          notes: payload.notes || '',
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        // Eagerly register invoice in refs before any await so rapid calls can never slip past
        invoicesRef.current = [invoiceRecord, ...invoicesRef.current.filter((i) => i.id !== invId)];
        cloudInvIdsRef.current.add(invId);
        if (cleanInvoiceNumber) cloudInvNumbersRef.current.add(cleanInvoiceNumber.toLowerCase());

        // Find existing customer by ID or exact Arabic name or phone
        const customer =
          rawCustomers.find((c) => payload.customerId && c.id === payload.customerId) ||
          rawCustomers.find((c) => c.name.trim() === cleanName) ||
          rawCustomers.find(
            (c) => payload.customerPhone.trim() && c.phone.trim() === payload.customerPhone.trim()
          );

        let customerId: string;
        if (customer) {
          customerId = customer.id;
          invoiceRecord.customerId = customerId;
          const updatedCustomer: Customer = {
            ...customer,
            name: cleanName,
            phone: payload.customerPhone.trim() || customer.phone,
            address: payload.customerAddress.trim() || customer.address,
            type: payload.customerType,
            invoiceCount: customer.invoiceCount + 1,
            debt: Math.round((customer.debt + payload.remaining) * 100) / 100,
            totalSpent: Math.round((customer.totalSpent + payload.total) * 100) / 100,
            updatedAt: nowIso,
          };
          setRawCustomers((prev) =>
            prev.map((c) => (c.id === customerId ? updatedCustomer : c))
          );
          if (ownerId) {
            try {
              await updateDoc(doc(db, 'users', ownerId, 'customers', customerId), {
                name: updatedCustomer.name.slice(0, 150),
                phone: updatedCustomer.phone.slice(0, 40),
                address: updatedCustomer.address.slice(0, 300),
                type: updatedCustomer.type,
                invoiceCount: updatedCustomer.invoiceCount,
                debt: updatedCustomer.debt,
                totalSpent: updatedCustomer.totalSpent,
                updatedAt: serverTimestamp(),
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/customers/${customerId}`);
            }
          }
        } else {
          customerId = generateId('cust');
          invoiceRecord.customerId = customerId;
          const newCust: Customer = {
            id: customerId,
            name: cleanName,
            phone: payload.customerPhone.trim(),
            address: payload.customerAddress.trim(),
            type: payload.customerType,
            invoiceCount: 1,
            debt: Math.max(0, payload.remaining),
            totalSpent: Math.max(0, payload.total),
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setRawCustomers((prev) => [...prev, newCust]);
          if (ownerId) {
            try {
              await setDoc(doc(db, 'users', ownerId, 'customers', customerId), {
                name: newCust.name.slice(0, 150),
                phone: newCust.phone.slice(0, 40),
                address: newCust.address.slice(0, 300),
                type: newCust.type,
                invoiceCount: 1,
                debt: newCust.debt,
                totalSpent: newCust.totalSpent,
                ownerId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/customers/${customerId}`);
            }
          }
        }

        // Build deterministic initial payment record BEFORE updating React state so invoice & transaction appear atomically together
        const paymentTx: Transaction | null =
          payload.paid > 0
            ? {
                id: paymentTxId,
                type: 'income',
                category: 'مبيعات فاتورة',
                amount: Math.round(Math.max(0, Number(payload.paid) || 0) * 100) / 100,
                description: `فاتورة رقم ${cleanInvoiceNumber} - ${cleanName}${
                  invoiceRecord.hasDelivery && invoiceRecord.deliveryZoneName
                    ? ` (توصيل: ${invoiceRecord.deliveryZoneName})`
                    : ''
                }`.slice(0, 300),
                dateStr: payload.dateStr,
                referenceId: invId,
                createdAt: nowIso,
              }
            : null;

        setInvoices((prev) => {
          const next = deduplicateInvoices([invoiceRecord, ...prev.filter((i) => i.id !== invId)]).unique;
          invoicesRef.current = next;
          return next;
        });

        if (paymentTx) {
          cloudTxIdsRef.current.add(paymentTxId);
          setTransactions((prev) =>
            deduplicateTransactions([paymentTx, ...prev.filter((x) => x.id !== paymentTxId)]).unique
          );
        }

        const parsedSeq = Number(cleanInvoiceNumber.replace(/\D/g, ''));
        setNextInvoiceSeq((s) =>
          Number.isFinite(parsedSeq) && parsedSeq >= s ? parsedSeq + 1 : s + 1
        );

        if (ownerId) {
          try {
            await setDoc(doc(db, 'users', ownerId, 'invoices', invId), {
              invoiceNumber: invoiceRecord.invoiceNumber.slice(0, 60),
              customerId: invoiceRecord.customerId,
              customerName: invoiceRecord.customerName.slice(0, 150),
              customerPhone: invoiceRecord.customerPhone.slice(0, 40),
              customerAddress: invoiceRecord.customerAddress.slice(0, 300),
              customerType: invoiceRecord.customerType,
              sellerName: invoiceRecord.sellerName.slice(0, 120),
              items: cleanItems,
              subtotal: invoiceRecord.subtotal,
              discount: invoiceRecord.discount,
              hasDelivery: Boolean(invoiceRecord.hasDelivery),
              ...(invoiceRecord.deliveryZoneId ? { deliveryZoneId: invoiceRecord.deliveryZoneId.slice(0, 128) } : {}),
              ...(invoiceRecord.deliveryZoneName ? { deliveryZoneName: invoiceRecord.deliveryZoneName.slice(0, 120) } : {}),
              deliveryFee: invoiceRecord.deliveryFee || 0,
              ...(invoiceRecord.courierId ? { courierId: invoiceRecord.courierId.slice(0, 128) } : {}),
              ...(invoiceRecord.courierName ? { courierName: invoiceRecord.courierName.slice(0, 120) } : {}),
              ...(invoiceRecord.courierPhone ? { courierPhone: invoiceRecord.courierPhone.slice(0, 40) } : {}),
              total: invoiceRecord.total,
              paid: invoiceRecord.paid,
              remaining: invoiceRecord.remaining,
              dateStr: invoiceRecord.dateStr,
              notes: (invoiceRecord.notes || '').slice(0, 500),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            console.error('Failed to persist invoice to cloud:', error);
          }

          if (paymentTx) {
            try {
              await setDoc(doc(db, 'users', ownerId, 'transactions', paymentTxId), {
                type: paymentTx.type,
                category: paymentTx.category,
                amount: paymentTx.amount,
                description: paymentTx.description,
                dateStr: paymentTx.dateStr,
                referenceId: invId,
                ownerId,
                createdAt: serverTimestamp(),
              });
            } catch (error) {
              console.error('Failed to persist invoice payment transaction to cloud:', error);
            }
          }
        }

        if (paymentTx) {
          await triggerAlert(
            'دخول نقدية للخزنة',
            `${paymentTx.category}: ${paymentTx.amount} ج.م — ${paymentTx.description}`,
            'income'
          );
        } else {
          await triggerAlert(
            'تم حفظ فاتورة آجلة',
            `فاتورة ${cleanInvoiceNumber} للعميل ${cleanName} بمبلغ ${payload.total} ج.م`,
            'income'
          );
        }

        return { status: 'saved', invoice: invoiceRecord };
      } finally {
        inFlightInvoiceKeysRef.current.delete(idLockKey);
        if (cleanInvoiceNumber) inFlightInvoiceKeysRef.current.delete(numLockKey);
        inFlightInvoiceKeysRef.current.delete(contentLockKey);
      }
    },
    [rawCustomers, triggerAlert]
  );

  // Permanently delete any legacy duplicate invoice/transaction documents from cloud & state
  const cleanupDuplicateInvoices = useCallback(async () => {
    const ownerId = auth.currentUser?.uid;
    const invIds = [...duplicateCleanupIds.invoiceIds];
    const txIds = [...duplicateCleanupIds.txIds];

    if (ownerId) {
      for (const id of invIds) {
        try {
          await deleteDoc(doc(db, 'users', ownerId, 'invoices', id));
          cloudInvIdsRef.current.delete(id);
        } catch (error) {
          console.error('Failed to delete duplicate invoice from cloud:', error);
        }
      }
      for (const id of txIds) {
        try {
          await deleteDoc(doc(db, 'users', ownerId, 'transactions', id));
          cloudTxIdsRef.current.delete(id);
        } catch (error) {
          console.error('Failed to delete duplicate transaction from cloud:', error);
        }
      }
    }

    setDuplicateCleanupIds({ invoiceIds: [], txIds: [] });
    if (invIds.length > 0 || txIds.length > 0) {
      void triggerAlert(
        'تم تنظيف السجلات المكررة',
        `تم حذف ${invIds.length} فاتورة مكررة و ${txIds.length} حركة مالية مكررة نهائياً.`,
        'income',
        false
      );
    }
    return { removedInvoices: invIds.length, removedTransactions: txIds.length };
  }, [duplicateCleanupIds, triggerAlert]);

  const linkInvoiceToAccounts = useCallback(
    async (invoiceId: string) => {
      const target = invoices.find((i) => i.id === invoiceId);
      if (!target) return;
      const missing = findUnlinkedPaidInvoices([target], transactions)[0]?.missingAmount || 0;
      if (missing <= 0) return;
      const deterministicTxId = buildInvoicePaymentTxId(target.id);
      const txId = transactions.some((t) => t.id === deterministicTxId)
        ? generateId('tx')
        : deterministicTxId;
      await addTransaction({
        id: txId,
        type: 'income',
        category: 'مبيعات فاتورة',
        amount: missing,
        description: `فاتورة رقم ${target.invoiceNumber} - ${target.customerName}${
          target.hasDelivery && target.deliveryZoneName
            ? ` (توصيل: ${target.deliveryZoneName})`
            : ''
        }`,
        dateStr: target.dateStr || getLocalDateStr(),
        referenceId: target.id,
      });
    },
    [invoices, transactions, addTransaction]
  );

  const collectInvoiceRemaining = useCallback(
    async (invoiceId: string, amount?: number) => {
      const target = invoices.find((i) => i.id === invoiceId);
      if (!target || target.remaining <= 0) return;
      const collect = Math.min(
        target.remaining,
        Math.max(0, amount !== undefined ? Number(amount) : target.remaining)
      );
      if (collect <= 0) return;

      const nextPaid = Math.round((target.paid + collect) * 100) / 100;
      const nextRemaining = Math.max(0, Math.round((target.total - nextPaid) * 100) / 100);
      const nowIso = new Date().toISOString();

      setInvoices((prev) => {
        const next = prev.map((inv) =>
          inv.id === invoiceId
            ? { ...inv, paid: nextPaid, remaining: nextRemaining, updatedAt: nowIso }
            : inv
        );
        invoicesRef.current = next;
        return next;
      });

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await updateDoc(doc(db, 'users', ownerId, 'invoices', invoiceId), {
            paid: nextPaid,
            remaining: nextRemaining,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          console.error('Failed to update invoice payment in cloud:', error);
        }
      }

      const cust = rawCustomers.find((c) => c.id === target.customerId);
      if (cust && cust.debt > 0) {
        const nextDebt = Math.max(0, Math.round((cust.debt - collect) * 100) / 100);
        await updateCustomer(cust.id, { debt: nextDebt });
      }

      await addTransaction({
        type: 'income',
        category: 'تحصيل متبقي فاتورة',
        amount: collect,
        description: `تحصيل متبقي فاتورة رقم ${target.invoiceNumber} - ${target.customerName}`,
        dateStr: getLocalDateStr(),
        referenceId: target.id,
      });
    },
    [invoices, rawCustomers, updateCustomer, addTransaction]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      const target = invoicesRef.current.find((i) => i.id === invoiceId);
      if (!target) return;

      invoicesRef.current = invoicesRef.current.filter((i) => i.id !== invoiceId);
      cloudInvIdsRef.current.delete(invoiceId);
      if (target.invoiceNumber) {
        cloudInvNumbersRef.current.delete(target.invoiceNumber.trim().toLowerCase());
      }
      setInvoices((prev) => {
        const next = prev.filter((i) => i.id !== invoiceId);
        invoicesRef.current = next;
        return next;
      });

      const detTxId = buildInvoicePaymentTxId(invoiceId);
      const linkedTxs = transactions.filter(
        (tx) =>
          tx.id === detTxId ||
          (tx.type === 'income' &&
            (tx.referenceId === invoiceId ||
              (!tx.referenceId && target.invoiceNumber && tx.description?.includes(target.invoiceNumber))))
      );
      if (linkedTxs.length > 0) {
        const linkedIds = new Set(linkedTxs.map((t) => t.id));
        setTransactions((prev) => prev.filter((t) => !linkedIds.has(t.id)));
      }

      const cust = rawCustomers.find((c) => c.id === target.customerId);
      if (cust) {
        await updateCustomer(cust.id, {
          invoiceCount: Math.max(0, cust.invoiceCount - 1),
          debt: Math.max(0, Math.round((cust.debt - target.remaining) * 100) / 100),
          totalSpent: Math.max(0, Math.round((cust.totalSpent - target.total) * 100) / 100),
        });
      }

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await deleteDoc(doc(db, 'users', ownerId, 'invoices', invoiceId));
        } catch (error) {
          console.error('Failed to delete invoice from cloud:', error);
        }
        for (const tx of linkedTxs) {
          try {
            await deleteDoc(doc(db, 'users', ownerId, 'transactions', tx.id));
            cloudTxIdsRef.current.delete(tx.id);
          } catch (error) {
            console.error('Failed to delete linked transaction from cloud:', error);
          }
        }
      }
    },
    [transactions, rawCustomers, updateCustomer]
  );

  const openInvoiceInEditor = useCallback((invoiceId: string) => {
    setOpenInvoiceId(invoiceId);
    setActiveSection('invoice');
  }, []);

  const clearOpenInvoice = useCallback(() => {
    setOpenInvoiceId(null);
  }, []);

  // --- Delivery Zones & Couriers ---
  const addDeliveryZone = useCallback(async (z: Omit<DeliveryZone, 'id'>) => {
    const clean = z.name.trim().slice(0, 120);
    if (!clean) return;
    const id = generateId('zone');
    const nowIso = new Date().toISOString();
    const record: DeliveryZone = {
      id,
      name: clean,
      price: Math.max(0, Number(z.price) || 0),
      notes: (z.notes || '').trim().slice(0, 300),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDeliveryZones((prev) => [...prev, record]);
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await setDoc(doc(db, 'users', ownerId, 'deliveryZones', id), {
          name: record.name,
          price: record.price,
          ...(record.notes ? { notes: record.notes } : {}),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/deliveryZones/${id}`);
      }
    }
  }, []);

  const updateDeliveryZone = useCallback(async (id: string, z: Partial<Omit<DeliveryZone, 'id'>>) => {
    setDeliveryZones((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...z, updatedAt: new Date().toISOString() } : item))
    );
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'deliveryZones', id), {
          ...z,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/deliveryZones/${id}`);
      }
    }
  }, []);

  const deleteDeliveryZone = useCallback(async (id: string) => {
    setDeliveryZones((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'deliveryZones', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/deliveryZones/${id}`);
      }
    }
  }, []);

  const addCourier = useCallback(async (c: Omit<Courier, 'id'>) => {
    const clean = c.name.trim().slice(0, 120);
    if (!clean) return;
    const id = generateId('cour');
    const nowIso = new Date().toISOString();
    const record: Courier = {
      id,
      name: clean,
      phone: (c.phone || '').trim().slice(0, 40),
      notes: (c.notes || '').trim().slice(0, 300),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setCouriers((prev) => [...prev, record]);
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await setDoc(doc(db, 'users', ownerId, 'couriers', id), {
          name: record.name,
          phone: record.phone,
          ...(record.notes ? { notes: record.notes } : {}),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/couriers/${id}`);
      }
    }
  }, []);

  const updateCourier = useCallback(async (id: string, c: Partial<Omit<Courier, 'id'>>) => {
    setCouriers((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...c, updatedAt: new Date().toISOString() } : item))
    );
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'couriers', id), {
          ...c,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/couriers/${id}`);
      }
    }
  }, []);

  const deleteCourier = useCallback(async (id: string) => {
    setCouriers((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'couriers', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/couriers/${id}`);
      }
    }
  }, []);

  // --- Bulk Excel Imports ---
  const commitOpsInChunks = useCallback(
    async (ops: Array<(batch: ReturnType<typeof writeBatch>) => void>, contextPath: string) => {
      const ownerId = auth.currentUser?.uid;
      if (!ownerId || ops.length === 0) return;
      try {
        for (let i = 0; i < ops.length; i += 350) {
          const batch = writeBatch(db);
          ops.slice(i, i + 350).forEach((fn) => fn(batch));
          await batch.commit();
        }
      } catch (error) {
        console.error(`Bulk import cloud sync failed for ${contextPath}:`, error);
      }
    },
    []
  );

  const importDeliveryZones = useCallback(
    async (
      rows: ParsedZoneRow[],
      mode: ImportMode
    ): Promise<{ created: number; updated: number; skipped: number }> => {
      const plan = planZoneImport(rows, deliveryZones, mode);
      const nowIso = new Date().toISOString();
      const createdRecords: DeliveryZone[] = plan.toCreate.map((z) => ({
        id: generateId('zone'),
        name: z.name.trim().slice(0, 120),
        price: Math.max(0, Number(z.price) || 0),
        notes: (z.notes || '').trim().slice(0, 300),
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      const updateMap = new Map(plan.toUpdate.map((u) => [u.id, u.patch]));

      setDeliveryZones((prev) => [
        ...prev.map((item) => {
          const patch = updateMap.get(item.id);
          return patch ? { ...item, ...patch, updatedAt: nowIso } : item;
        }),
        ...createdRecords,
      ]);

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
        createdRecords.forEach((rec) => {
          ops.push((b) =>
            b.set(doc(db, 'users', ownerId, 'deliveryZones', rec.id), {
              name: rec.name,
              price: rec.price,
              ...(rec.notes ? { notes: rec.notes } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        });
        plan.toUpdate.forEach(({ id, patch }) => {
          const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
          if (patch.name !== undefined) payload.name = patch.name.slice(0, 120);
          if (patch.price !== undefined) payload.price = Math.max(0, Number(patch.price) || 0);
          if (patch.notes !== undefined) payload.notes = patch.notes.slice(0, 300);
          ops.push((b) => b.update(doc(db, 'users', ownerId, 'deliveryZones', id), payload));
        });
        await commitOpsInChunks(ops, 'deliveryZones');
      }

      setLastSavedAt(nowIso);
      return {
        created: createdRecords.length,
        updated: plan.toUpdate.length,
        skipped: plan.skippedCount,
      };
    },
    [deliveryZones, commitOpsInChunks]
  );

  const importCustomers = useCallback(
    async (
      rows: ParsedCustomerRow[],
      mode: ImportMode
    ): Promise<{ created: number; updated: number; skipped: number }> => {
      const plan = planCustomerImport(rows, rawCustomers, mode);
      const nowIso = new Date().toISOString();
      const createdRecords: Customer[] = plan.toCreate.map((c) => ({
        id: generateId('cust'),
        name: c.name.trim().slice(0, 150),
        phone: (c.phone || '').trim().slice(0, 40),
        address: (c.address || '').trim().slice(0, 300),
        type: c.type,
        invoiceCount: 0,
        debt: Math.max(0, Number(c.debt) || 0),
        totalSpent: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      const updateMap = new Map(plan.toUpdate.map((u) => [u.id, u.patch]));

      setRawCustomers((prev) => [
        ...prev.map((item) => {
          const patch = updateMap.get(item.id);
          return patch ? { ...item, ...patch, updatedAt: nowIso } : item;
        }),
        ...createdRecords,
      ]);

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
        createdRecords.forEach((rec) => {
          ops.push((b) =>
            b.set(doc(db, 'users', ownerId, 'customers', rec.id), {
              name: rec.name,
              phone: rec.phone,
              address: rec.address,
              type: rec.type,
              invoiceCount: 0,
              debt: rec.debt,
              totalSpent: 0,
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        });
        plan.toUpdate.forEach(({ id, patch }) => {
          const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
          if (patch.name !== undefined) payload.name = patch.name.slice(0, 150);
          if (patch.phone !== undefined) payload.phone = patch.phone.slice(0, 40);
          if (patch.address !== undefined) payload.address = patch.address.slice(0, 300);
          if (patch.type !== undefined) payload.type = patch.type;
          if (patch.debt !== undefined) payload.debt = Math.max(0, Number(patch.debt) || 0);
          ops.push((b) => b.update(doc(db, 'users', ownerId, 'customers', id), payload));
        });
        await commitOpsInChunks(ops, 'customers');
      }

      setLastSavedAt(nowIso);
      return {
        created: createdRecords.length,
        updated: plan.toUpdate.length,
        skipped: plan.skippedCount,
      };
    },
    [rawCustomers, commitOpsInChunks]
  );

  const importProducts = useCallback(
    async (
      rows: ParsedProductRow[],
      mode: ImportMode
    ): Promise<{ created: number; updated: number; skipped: number; newCategories: number }> => {
      const plan = planProductImport(rows, products, categories, mode);
      const nowIso = new Date().toISOString();

      // Prepare categories map and auto-create any missing categories
      const catKeyToId = new Map<string, string>();
      categories.forEach((c) => catKeyToId.set(normalizeNameKey(c.name), c.id));
      const newCategoryRecords: Category[] = [];
      for (const catName of plan.newCategoryNames) {
        const clean = catName.trim().slice(0, 100);
        if (!clean) continue;
        const key = normalizeNameKey(clean);
        if (catKeyToId.has(key)) continue;
        const newCat: Category = {
          id: generateId('cat'),
          name: clean,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        catKeyToId.set(key, newCat.id);
        newCategoryRecords.push(newCat);
      }

      const fallbackCatId = categories[0]?.id || newCategoryRecords[0]?.id || 'cat-general';
      const createdRecords: Product[] = plan.toCreate.map((item) => {
        const { __categoryName, ...rest } = item;
        const catId = catKeyToId.get(normalizeNameKey(__categoryName)) || fallbackCatId;
        return {
          ...rest,
          id: generateId('prod'),
          categoryId: catId,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      });

      const updateMap = new Map<string, Partial<Omit<Product, 'id'>>>();
      plan.toUpdate.forEach(({ id, patch, __categoryName }) => {
        const catId = catKeyToId.get(normalizeNameKey(__categoryName));
        updateMap.set(id, {
          ...patch,
          ...(catId ? { categoryId: catId } : {}),
        });
      });

      if (newCategoryRecords.length > 0) {
        setCategories((prev) => [...prev, ...newCategoryRecords]);
      }
      setProducts((prev) => [
        ...createdRecords,
        ...prev.map((item) => {
          const patch = updateMap.get(item.id);
          return patch ? { ...item, ...patch, updatedAt: nowIso } : item;
        }),
      ]);

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
        newCategoryRecords.forEach((cat) => {
          ops.push((b) =>
            b.set(doc(db, 'users', ownerId, 'categories', cat.id), {
              name: cat.name,
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        });
        createdRecords.forEach((p) => {
          ops.push((b) =>
            b.set(doc(db, 'users', ownerId, 'products', p.id), {
              name: p.name.slice(0, 150),
              categoryId: p.categoryId,
              unitType: p.unitType,
              ...(p.defaultSize ? { defaultSize: p.defaultSize.slice(0, 60) } : {}),
              ...(typeof p.widthCm === 'number' ? { widthCm: p.widthCm } : {}),
              ...(typeof p.heightCm === 'number' ? { heightCm: p.heightCm } : {}),
              retailPrice: Math.max(0, Number(p.retailPrice) || 0),
              wholesalePrice: Math.max(0, Number(p.wholesalePrice) || 0),
              ...(p.notes ? { notes: p.notes.slice(0, 300) } : {}),
              ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        });
        updateMap.forEach((patch, id) => {
          const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
          if (patch.name !== undefined) payload.name = patch.name.slice(0, 150);
          if (patch.categoryId !== undefined) payload.categoryId = patch.categoryId;
          if (patch.unitType !== undefined) payload.unitType = patch.unitType;
          if (patch.defaultSize !== undefined) payload.defaultSize = patch.defaultSize.slice(0, 60);
          if (typeof patch.widthCm === 'number') payload.widthCm = patch.widthCm;
          if (typeof patch.heightCm === 'number') payload.heightCm = patch.heightCm;
          if (patch.retailPrice !== undefined) payload.retailPrice = Math.max(0, Number(patch.retailPrice) || 0);
          if (patch.wholesalePrice !== undefined) payload.wholesalePrice = Math.max(0, Number(patch.wholesalePrice) || 0);
          if (patch.notes !== undefined) payload.notes = patch.notes.slice(0, 300);
          ops.push((b) => b.update(doc(db, 'users', ownerId, 'products', id), payload));
        });
        await commitOpsInChunks(ops, 'products');
      }

      setLastSavedAt(nowIso);
      return {
        created: createdRecords.length,
        updated: updateMap.size,
        skipped: plan.skippedCount,
        newCategories: newCategoryRecords.length,
      };
    },
    [products, categories, commitOpsInChunks]
  );

  // --- Employees ---
  const addEmployee = useCallback(async (e: Omit<Employee, 'id'>) => {
    const id = generateId('emp');
    const nowIso = new Date().toISOString();
    const record: Employee = { ...e, id, createdAt: nowIso, updatedAt: nowIso };
    setEmployees((prev) => [...prev, record]);
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await setDoc(doc(db, 'users', ownerId, 'employees', id), {
          name: e.name.slice(0, 150),
          role: (e.role || '').slice(0, 100),
          phone: (e.phone || '').slice(0, 40),
          monthlySalary: Math.max(0, Number(e.monthlySalary) || 0),
          shiftStart: e.shiftStart,
          shiftEnd: e.shiftEnd,
          workHoursPerDay: Math.max(1, Number(e.workHoursPerDay) || 8),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/employees/${id}`);
      }
    }
  }, []);

  const updateEmployee = useCallback(async (id: string, e: Partial<Omit<Employee, 'id'>>) => {
    setEmployees((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...e, updatedAt: new Date().toISOString() } : item))
    );
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await updateDoc(doc(db, 'users', ownerId, 'employees', id), {
          ...e,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/employees/${id}`);
      }
    }
  }, []);

  const deleteEmployee = useCallback(async (id: string) => {
    setEmployees((prev) => prev.filter((item) => item.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'employees', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/employees/${id}`);
      }
    }
  }, []);

  // --- Attendance ---
  const recordCheckIn = useCallback(
    async (employeeId: string, customTime?: string, dateStr?: string, notes?: string): Promise<boolean> => {
      const emp = employees.find((e) => e.id === employeeId);
      if (!emp) return false;
      const dStr = dateStr || getLocalDateStr();
      if (isFriday(dStr)) {
        void triggerAlert(
          'يوم الجمعة إجازة رسمية',
          'لا يتم تسجيل حضور أو انصراف أو خصومات يوم الجمعة.',
          'attendance',
          false
        );
        return false;
      }
      const time = customTime || getCurrentTimeHHMM();
      const lateMinutes = calculateLateMinutes(emp.shiftStart, time);
      const halfDayPenalty = isHalfDayPenalty(lateMinutes);
      const status: 'present' | 'late' = lateMinutes > 0 ? 'late' : 'present';
      const id = generateId('att');
      const nowIso = new Date().toISOString();

      const record: AttendanceRecord = {
        id,
        employeeId: emp.id,
        employeeName: emp.name,
        dateStr: dStr,
        checkIn: time,
        checkOut: '',
        lateMinutes,
        halfDayPenalty,
        status,
        notes:
          notes ||
          (halfDayPenalty ? 'تأخير ساعتين فأكثر — خصم نصف يوم تلقائي' : ''),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setAttendance((prev) => [record, ...prev]);

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'attendance', id), {
            employeeId: record.employeeId,
            employeeName: record.employeeName.slice(0, 150),
            dateStr: record.dateStr,
            checkIn: record.checkIn,
            checkOut: '',
            lateMinutes: record.lateMinutes,
            halfDayPenalty: record.halfDayPenalty,
            status: record.status,
            notes: (record.notes || '').slice(0, 300),
            ownerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/attendance/${id}`);
        }
      }

      await triggerAlert(
        halfDayPenalty ? 'حضور متأخر مع خصم نصف يوم' : 'تسجيل حضور موظف',
        `${emp.name} حضر الساعة ${time}${lateMinutes > 0 ? ` (تأخير ${lateMinutes} دقيقة)` : ' في الموعد'}`,
        'attendance'
      );
      return true;
    },
    [employees, triggerAlert]
  );

  const recordHistoricalAttendance = useCallback(
    async (payload: {
      employeeId: string;
      dateStr: string;
      status: 'present' | 'late' | 'absent';
      checkIn?: string;
      checkOut?: string;
      notes?: string;
    }): Promise<boolean> => {
      const emp = employees.find((e) => e.id === payload.employeeId);
      if (!emp || !payload.dateStr) return false;
      if (isFriday(payload.dateStr)) {
        void triggerAlert(
          'يوم الجمعة إجازة رسمية',
          'تم إغلاق يوم الجمعة كإجازة ولا يمكن تسجيل تأخير أو غياب فيه.',
          'attendance',
          false
        );
        return false;
      }

      const checkIn = payload.status === 'absent' ? '' : (payload.checkIn || emp.shiftStart);
      const checkOut = payload.status === 'absent' ? '' : (payload.checkOut || '');
      const lateMinutes =
        payload.status === 'absent' ? 0 : calculateLateMinutes(emp.shiftStart, checkIn);
      const halfDayPenalty = payload.status !== 'absent' && isHalfDayPenalty(lateMinutes);
      const nextStatus: 'present' | 'late' | 'absent' =
        payload.status === 'absent' ? 'absent' : lateMinutes > 0 || payload.status === 'late' ? 'late' : 'present';

      const id = generateId('att');
      const nowIso = new Date().toISOString();
      const record: AttendanceRecord = {
        id,
        employeeId: emp.id,
        employeeName: emp.name,
        dateStr: payload.dateStr,
        checkIn,
        checkOut,
        lateMinutes,
        halfDayPenalty,
        status: nextStatus,
        notes: (payload.notes || (nextStatus === 'absent' ? 'توثيق غياب من أول الشهر' : halfDayPenalty ? 'توثيق تأخير ساعتين فأكثر — خصم نصف يوم' : 'توثيق سجل من أول الشهر')).slice(0, 300),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setAttendance((prev) =>
        [record, ...prev].sort((a, b) => (b.dateStr || '').localeCompare(a.dateStr || ''))
      );

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'attendance', id), {
            employeeId: record.employeeId,
            employeeName: record.employeeName.slice(0, 150),
            dateStr: record.dateStr,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            lateMinutes: record.lateMinutes,
            halfDayPenalty: record.halfDayPenalty,
            status: record.status,
            notes: record.notes || '',
            ownerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/attendance/${id}`);
        }
      }

      await triggerAlert(
        nextStatus === 'absent' ? 'توثيق غياب موظف' : halfDayPenalty ? 'توثيق تأخير (نصف يوم)' : 'توثيق سجل حضور',
        `${emp.name} — بتاريخ ${payload.dateStr}`,
        'attendance',
        true
      );
      return true;
    },
    [employees, triggerAlert]
  );

  const recordCheckOut = useCallback(
    async (attendanceId: string, customTime?: string) => {
      const target = attendance.find((a) => a.id === attendanceId);
      if (!target) return;
      const time = customTime || getCurrentTimeHHMM();
      setAttendance((prev) =>
        prev.map((a) =>
          a.id === attendanceId
            ? { ...a, checkOut: time, updatedAt: new Date().toISOString() }
            : a
        )
      );
      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await updateDoc(doc(db, 'users', ownerId, 'attendance', attendanceId), {
            checkOut: time,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/attendance/${attendanceId}`);
        }
      }
      await triggerAlert(
        'تسجيل انصراف موظف',
        `${target.employeeName} انصرف الساعة ${time}`,
        'attendance'
      );
    },
    [attendance, triggerAlert]
  );

  const updateAttendanceRecord = useCallback(
    async (
      id: string,
      updates: { checkIn: string; checkOut: string; status: 'present' | 'late' | 'absent'; notes?: string }
    ) => {
      const target = attendance.find((a) => a.id === id);
      if (!target) return;
      const emp = employees.find((e) => e.id === target.employeeId);
      const lateMinutes =
        updates.status === 'absent'
          ? 0
          : calculateLateMinutes(emp?.shiftStart || '09:00', updates.checkIn);
      const halfDayPenalty = updates.status !== 'absent' && isHalfDayPenalty(lateMinutes);
      const nextStatus =
        updates.status === 'absent' ? 'absent' : lateMinutes > 0 ? 'late' : 'present';

      setAttendance((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                checkIn: updates.checkIn,
                checkOut: updates.checkOut,
                lateMinutes,
                halfDayPenalty,
                status: nextStatus,
                notes: updates.notes || '',
                updatedAt: new Date().toISOString(),
              }
            : a
        )
      );
      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await updateDoc(doc(db, 'users', ownerId, 'attendance', id), {
            checkIn: updates.checkIn,
            checkOut: updates.checkOut,
            lateMinutes,
            halfDayPenalty,
            status: nextStatus,
            notes: (updates.notes || '').slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${ownerId}/attendance/${id}`);
        }
      }
      await triggerAlert(
        'تعديل سجل حضور',
        `تم تعديل سجل ${target.employeeName} بتاريخ ${target.dateStr}`,
        'attendance'
      );
    },
    [attendance, employees, triggerAlert]
  );

  const deleteAttendanceRecord = useCallback(async (id: string) => {
    setAttendance((prev) => prev.filter((a) => a.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'attendance', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/attendance/${id}`);
      }
    }
  }, []);

  // --- Advances (auto-creates cashflow expense when live + deducts from payroll) ---
  const addAdvance = useCallback(
    async (payload: {
      employeeId: string;
      amount: number;
      reason: string;
      dateStr?: string;
      recordCashflow?: boolean;
    }) => {
      const emp = employees.find((e) => e.id === payload.employeeId);
      if (!emp) return;
      const amount = Math.max(0, Number(payload.amount) || 0);
      if (amount <= 0) return;
      const dStr = payload.dateStr || getLocalDateStr();
      const mKey = dStr.slice(0, 7);
      const id = generateId('adv');
      const nowIso = new Date().toISOString();
      const shouldLogCashflow = payload.recordCashflow !== false;

      const record: SalaryAdvance = {
        id,
        employeeId: emp.id,
        employeeName: emp.name,
        amount,
        dateStr: dStr,
        monthKey: mKey,
        reason: payload.reason.trim().slice(0, 300),
        createdAt: nowIso,
      };
      setAdvances((prev) =>
        [record, ...prev].sort((a, b) => (b.dateStr || '').localeCompare(a.dateStr || ''))
      );

      const txId = generateId('tx');
      const txRecord: Transaction | null = shouldLogCashflow
        ? {
            id: txId,
            type: 'expense',
            category: 'سلفة موظف',
            amount,
            description: `سلفة للموظف ${emp.name}${record.reason ? ` - ${record.reason}` : ''}`,
            dateStr: dStr,
            referenceId: id,
            createdAt: nowIso,
          }
        : null;
      if (txRecord) {
        setTransactions((prev) => [txRecord, ...prev]);
      }

      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'advances', id), {
            employeeId: emp.id,
            employeeName: emp.name.slice(0, 150),
            amount,
            dateStr: dStr,
            monthKey: mKey,
            reason: record.reason,
            ownerId,
            createdAt: serverTimestamp(),
          });
          if (txRecord) {
            await setDoc(doc(db, 'users', ownerId, 'transactions', txId), {
              type: 'expense',
              category: 'سلفة موظف',
              amount,
              description: txRecord.description.slice(0, 300),
              dateStr: dStr,
              referenceId: id,
              ownerId,
              createdAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/advances/${id}`);
        }
      }

      await triggerAlert(
        shouldLogCashflow ? 'صرف سلفة موظف' : 'توثيق سلفة سابقة',
        `سلفة ${amount} ج.م للموظف ${emp.name} بتاريخ ${dStr} (تُخصم تلقائياً من الراتب)`,
        'advance'
      );
    },
    [employees, triggerAlert]
  );

  const deleteAdvance = useCallback(async (id: string) => {
    setAdvances((prev) => prev.filter((a) => a.id !== id));
    const ownerId = auth.currentUser?.uid;
    if (ownerId) {
      try {
        await deleteDoc(doc(db, 'users', ownerId, 'advances', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${ownerId}/advances/${id}`);
      }
    }
  }, []);

  // --- Theme & Invoice Design Settings (debounced Firestore save) ---
  const persistThemeDebounced = useCallback((nextTheme: ThemeSettings) => {
    const ownerId = auth.currentUser?.uid;
    if (!ownerId) return;
    if (themeSaveTimerRef.current) clearTimeout(themeSaveTimerRef.current);
    themeSaveTimerRef.current = setTimeout(() => {
      void setDoc(
        doc(db, 'users', ownerId, 'settings', 'main'),
        {
          ...nextTheme,
          ownerId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => {
        handleFirestoreError(error, OperationType.WRITE, `users/${ownerId}/settings/main`);
      });
    }, 1000);
  }, []);

  const updateTheme = useCallback(
    (patch: Partial<ThemeSettings>) => {
      setTheme((prev) => {
        const next = { ...prev, ...patch };
        persistThemeDebounced(next);
        return next;
      });
    },
    [persistThemeDebounced]
  );

  const updateInvoiceConfig = useCallback(
    (patch: Partial<ThemeSettings['invoiceConfig']>) => {
      setTheme((prev) => {
        const next: ThemeSettings = {
          ...prev,
          invoiceConfig: {
            ...prev.invoiceConfig,
            ...patch,
          },
        };
        persistThemeDebounced(next);
        return next;
      });
    },
    [persistThemeDebounced]
  );

  const toggleDarkMode = useCallback(() => {
    setTheme((prev) => {
      const nextDark = !prev.darkMode;
      const next: ThemeSettings = {
        ...prev,
        darkMode: nextDark,
        ...(nextDark ? DARK_THEME_DEFAULTS : LIGHT_THEME_DEFAULTS),
      };
      persistThemeDebounced(next);
      return next;
    });
  }, [persistThemeDebounced]);

  const resetTheme = useCallback(() => {
    const fresh: ThemeSettings = {
      ...DEFAULT_THEME_SETTINGS,
      invoiceConfig: {
        ...DEFAULT_INVOICE_CONFIG,
        sectionOrder: [...DEFAULT_INVOICE_CONFIG.sectionOrder],
      },
    };
    setTheme(fresh);
    persistThemeDebounced(fresh);
  }, [persistThemeDebounced]);

  const updateInvoiceStudio = useCallback((patch: Partial<InvoiceStudioConfig>) => {
    setInvoiceStudio((prev) => normalizeInvoiceStudioConfig({ ...prev, ...patch }));
  }, []);

  const resetInvoiceStudio = useCallback(() => {
    setInvoiceStudio(normalizeInvoiceStudioConfig(DEFAULT_INVOICE_STUDIO));
  }, []);

  const updateAppLayout = useCallback((patch: Partial<AppLayoutConfig>) => {
    setAppLayout((prev) => normalizeAppLayoutConfig({ ...prev, ...patch }));
  }, []);

  const resetAppLayout = useCallback(() => {
    setAppLayout(normalizeAppLayoutConfig(DEFAULT_APP_LAYOUT));
  }, []);

  const value: AppContextValue = {
    activeSection,
    setActiveSection,
    newInvoiceRequestSeq,
    openNewInvoice,
    user,
    authReady,
    cloudSynced,
    syncBusy,
    lastSavedAt,
    signInCloud,
    signOutCloud,
    uploadLocalToCloud,
    saveAllNow,
    now,
    todayStr,
    monthKey,
    categories,
    products,
    customers,
    invoices,
    transactions,
    employees,
    attendance,
    advances,
    alerts,
    deliveryZones,
    couriers,
    theme,
    nextInvoiceNumber,
    activeBanner,
    dismissBanner,
    showQuickExpense,
    setShowQuickExpense,
    showQuickAdvance,
    setShowQuickAdvance,
    showQuickCheckOut,
    setShowQuickCheckOut,
    addCategory,
    updateCategory,
    deleteCategory,
    addProduct,
    updateProduct,
    deleteProduct,
    importProducts,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    payCustomerDebt,
    importCustomers,
    saveInvoice,
    deleteInvoice,
    collectInvoiceRemaining,
    linkInvoiceToAccounts,
    duplicateRecordCount: duplicateCleanupIds.invoiceIds.length + duplicateCleanupIds.txIds.length,
    cleanupDuplicateInvoices,
    openInvoiceId,
    openInvoiceInEditor,
    clearOpenInvoice,
    addTransaction,
    deleteTransaction,
    addDeliveryZone,
    updateDeliveryZone,
    deleteDeliveryZone,
    importDeliveryZones,
    addCourier,
    updateCourier,
    deleteCourier,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    recordCheckIn,
    recordCheckOut,
    recordHistoricalAttendance,
    updateAttendanceRecord,
    deleteAttendanceRecord,
    addAdvance,
    deleteAdvance,
    updateTheme,
    updateInvoiceConfig,
    toggleDarkMode,
    resetTheme,
    triggerAlert,
    markAlertSeen,
    markAllAlertsSeen,
    unseenAlertsCount,
    alarmSettings,
    updateAlarmSettings,
    ringingAlertIds,
    isAlarmRinging: ringingAlertIds.length > 0,
    stopAlarm,
    testContinuousAlarm,
    sendTestBackgroundPush,
    verifyPushChannel,
    lastPushStatus,
    wakeLockActive,
    invoiceStudio,
    updateInvoiceStudio,
    resetInvoiceStudio,
    appLayout,
    updateAppLayout,
    resetAppLayout,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
