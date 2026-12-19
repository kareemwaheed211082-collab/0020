import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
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
  Customer,
  CustomerType,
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
  calculateLateMinutes,
  generateId,
  getCurrentTimeHHMM,
  getLocalDateStr,
  getMonthKey,
  isHalfDayPenalty,
  sortAndNumberCustomers,
} from '../utils/calculations';
import {
  playAlertTone,
  sendBrowserNotification,
  triggerVibration,
} from '../utils/notifications';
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
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : seed.invoices,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : seed.transactions,
        employees: Array.isArray(parsed.employees) ? parsed.employees : seed.employees,
        attendance: Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance,
        advances: Array.isArray(parsed.advances) ? parsed.advances : seed.advances,
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts : seed.alerts,
        theme: parsed.theme
          ? {
              ...DEFAULT_THEME_SETTINGS,
              ...parsed.theme,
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
  total: number;
  paid: number;
  remaining: number;
  dateStr: string;
  notes?: string;
}

export interface AppContextValue {
  // Navigation & Auth
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  user: User | null;
  authReady: boolean;
  cloudSynced: boolean;
  syncBusy: boolean;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  uploadLocalToCloud: () => Promise<void>;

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

  // Mutations — Products & Categories
  addCategory: (name: string) => Promise<void>;
  updateCategory: (id: string, name: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addProduct: (p: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, p: Partial<Omit<Product, 'id'>>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  // Mutations — Customers
  addCustomer: (c: Omit<Customer, 'id' | 'invoiceCount' | 'debt' | 'totalSpent'> & { debt?: number }) => Promise<Customer>;
  updateCustomer: (id: string, c: Partial<Omit<Customer, 'id'>>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  payCustomerDebt: (customerId: string, amount: number, note?: string) => Promise<void>;

  // Mutations — Invoices & Cashflow
  saveInvoice: (payload: SaveInvoicePayload) => Promise<Invoice>;
  addTransaction: (t: { type: 'income' | 'expense'; category: string; amount: number; description: string; dateStr?: string }) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  // Mutations — Employees, Attendance & Advances
  addEmployee: (e: Omit<Employee, 'id'>) => Promise<void>;
  updateEmployee: (id: string, e: Partial<Omit<Employee, 'id'>>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  recordCheckIn: (employeeId: string, customTime?: string, dateStr?: string, notes?: string) => Promise<void>;
  recordCheckOut: (attendanceId: string, customTime?: string) => Promise<void>;
  updateAttendanceRecord: (id: string, updates: { checkIn: string; checkOut: string; status: 'present' | 'late' | 'absent'; notes?: string }) => Promise<void>;
  deleteAttendanceRecord: (id: string) => Promise<void>;
  addAdvance: (payload: { employeeId: string; amount: number; reason: string; dateStr?: string }) => Promise<void>;
  deleteAdvance: (id: string) => Promise<void>;

  // Theme & Alerts
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  updateInvoiceConfig: (patch: Partial<ThemeSettings['invoiceConfig']>) => void;
  toggleDarkMode: () => void;
  resetTheme: () => void;
  triggerAlert: (title: string, message: string, alertType: AlertType, persistToCloud?: boolean) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialRef = useRef<PersistedState | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadLocalState();
  }
  const init = initialRef.current;

  const [activeSection, setActiveSection] = useState<NavSection>('invoice');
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
  const [theme, setTheme] = useState<ThemeSettings>(init.theme);
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState<number>(init.nextInvoiceSeq);

  const [activeBanner, setActiveBanner] = useState<AlertEvent | null>(null);
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [showQuickAdvance, setShowQuickAdvance] = useState(false);

  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenAlertIdsRef = useRef<Set<string>>(new Set(init.alerts.map((a) => a.id)));
  const firstAlertSnapshotRef = useRef(true);
  const themeSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todayStr = getLocalDateStr(now);
  const monthKey = getMonthKey(now);

  // Real-time ticking clock (updates every second)
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Apply CSS custom properties and Tailwind dark class whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--kp-accent', theme.accentColor);
    root.style.setProperty('--kp-bg', theme.bgColor);
    root.style.setProperty('--kp-surface', theme.surfaceColor);
    root.style.setProperty('--kp-text', theme.textColor);
    root.style.setProperty('--kp-icon', theme.iconColor);
    root.style.setProperty('--kp-sidebar', theme.sidebarColor);
    root.style.setProperty('--kp-font-size', `${theme.fontSize}px`);
    root.style.setProperty('--kp-text-align', theme.textAlign);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme.accentColor);
    }
  }, [theme]);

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
    (event: AlertEvent) => {
      setActiveBanner(event);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => {
        setActiveBanner(null);
      }, 7500);

      if (theme.soundAlerts) {
        playAlertTone(event.alertType);
      }
      triggerVibration();
      if (theme.browserAlerts) {
        void sendBrowserNotification(event.title, event.message);
      }
    },
    [theme.soundAlerts, theme.browserAlerts]
  );

  const dismissBanner = useCallback(() => {
    setActiveBanner(null);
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
    listen<Invoice>('invoices', setInvoices, 150, (items) => {
      if (items.length > 0) {
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setInvoices(items);
      }
    });
    listen<Transaction>('transactions', setTransactions, 200, (items) => {
      if (items.length > 0) {
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setTransactions(items);
      }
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
      if (items.length > 0) {
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAdvances(items);
      }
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
            showHighAlert(a);
          }
        }
      }
      if (items.length > 0) setAlerts(items);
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

  const nextInvoiceNumber = useMemo(
    () => `KP-${nextInvoiceSeq}`,
    [nextInvoiceSeq]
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

  const uploadLocalToCloud = useCallback(async () => {
    const ownerId = auth.currentUser?.uid;
    if (!ownerId) return;
    setSyncBusy(true);
    try {
      const batch = writeBatch(db);
      categories.forEach((c) => {
        batch.set(doc(db, 'users', ownerId, 'categories', c.id), {
          name: c.name.slice(0, 100),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      products.forEach((p) => {
        batch.set(doc(db, 'users', ownerId, 'products', p.id), {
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
        });
      });
      rawCustomers.forEach((c) => {
        batch.set(doc(db, 'users', ownerId, 'customers', c.id), {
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
        });
      });
      employees.forEach((e) => {
        batch.set(doc(db, 'users', ownerId, 'employees', e.id), {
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
        });
      });
      transactions.slice(0, 30).forEach((t) => {
        batch.set(doc(db, 'users', ownerId, 'transactions', t.id), {
          type: t.type,
          category: t.category.slice(0, 80),
          amount: Math.max(0.01, t.amount),
          description: (t.description || '').slice(0, 300),
          dateStr: t.dateStr,
          ...(t.referenceId ? { referenceId: t.referenceId.slice(0, 128) } : {}),
          ownerId,
          createdAt: serverTimestamp(),
        });
      });
      batch.set(doc(db, 'users', ownerId, 'settings', 'main'), {
        ...theme,
        ownerId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      void triggerAlert('تم رفع البيانات', 'تمت مزامنة البيانات المحلية مع السحابة بنجاح.', 'income', false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${ownerId}/batch-seed`);
    } finally {
      setSyncBusy(false);
    }
  }, [categories, products, rawCustomers, employees, transactions, theme, triggerAlert]);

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
      type: 'income' | 'expense';
      category: string;
      amount: number;
      description: string;
      dateStr?: string;
    }) => {
      const amount = Math.max(0, Number(t.amount) || 0);
      if (amount <= 0) return;
      const id = generateId('tx');
      const dateStr = t.dateStr || getLocalDateStr();
      const nowIso = new Date().toISOString();
      const record: Transaction = {
        id,
        type: t.type,
        category: t.category.slice(0, 80),
        amount,
        description: t.description.slice(0, 300),
        dateStr,
        createdAt: nowIso,
      };
      setTransactions((prev) => [record, ...prev]);
      const ownerId = auth.currentUser?.uid;
      if (ownerId) {
        try {
          await setDoc(doc(db, 'users', ownerId, 'transactions', id), {
            type: record.type,
            category: record.category,
            amount: record.amount,
            description: record.description,
            dateStr: record.dateStr,
            ownerId,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/transactions/${id}`);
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

  // --- Save Invoice (auto-creates/updates customer + debt + today income!) ---
  const saveInvoice = useCallback(
    async (payload: SaveInvoicePayload): Promise<Invoice> => {
      const cleanName = payload.customerName.trim() || 'عميل نقدي';
      const nowIso = new Date().toISOString();
      const invId = payload.id || generateId('inv');

      // Find existing customer by ID or exact Arabic name or phone
      let customer =
        rawCustomers.find((c) => payload.customerId && c.id === payload.customerId) ||
        rawCustomers.find((c) => c.name.trim() === cleanName) ||
        rawCustomers.find(
          (c) => payload.customerPhone.trim() && c.phone.trim() === payload.customerPhone.trim()
        );

      let customerId: string;
      if (customer) {
        customerId = customer.id;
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
        const ownerId = auth.currentUser?.uid;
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
        const ownerId = auth.currentUser?.uid;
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

      const invoiceRecord: Invoice = {
        id: invId,
        invoiceNumber: payload.invoiceNumber,
        customerId,
        customerName: cleanName,
        customerPhone: payload.customerPhone.trim(),
        customerAddress: payload.customerAddress.trim(),
        customerType: payload.customerType,
        sellerName: payload.sellerName.trim(),
        items: payload.items.slice(0, 50),
        subtotal: payload.subtotal,
        discount: payload.discount,
        total: payload.total,
        paid: payload.paid,
        remaining: payload.remaining,
        dateStr: payload.dateStr,
        notes: payload.notes || '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setInvoices((prev) => [invoiceRecord, ...prev.filter((i) => i.id !== invId)]);
      setNextInvoiceSeq((s) => s + 1);

      const ownerId = auth.currentUser?.uid;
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
            items: invoiceRecord.items,
            subtotal: invoiceRecord.subtotal,
            discount: invoiceRecord.discount,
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
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/invoices/${invId}`);
        }
      }

      if (payload.paid > 0) {
        await addTransaction({
          type: 'income',
          category: 'مبيعات فاتورة',
          amount: payload.paid,
          description: `فاتورة رقم ${payload.invoiceNumber} - ${cleanName}`,
          dateStr: payload.dateStr,
        });
      } else {
        await triggerAlert(
          'تم حفظ فاتورة آجلة',
          `فاتورة ${payload.invoiceNumber} للعميل ${cleanName} بمبلغ ${payload.total} ج.م`,
          'income'
        );
      }

      return invoiceRecord;
    },
    [rawCustomers, addTransaction, triggerAlert]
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
    async (employeeId: string, customTime?: string, dateStr?: string, notes?: string) => {
      const emp = employees.find((e) => e.id === employeeId);
      if (!emp) return;
      const dStr = dateStr || getLocalDateStr();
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

  // --- Advances (auto-creates cashflow expense + deducts from payroll) ---
  const addAdvance = useCallback(
    async (payload: { employeeId: string; amount: number; reason: string; dateStr?: string }) => {
      const emp = employees.find((e) => e.id === payload.employeeId);
      if (!emp) return;
      const amount = Math.max(0, Number(payload.amount) || 0);
      if (amount <= 0) return;
      const dStr = payload.dateStr || getLocalDateStr();
      const mKey = dStr.slice(0, 7);
      const id = generateId('adv');
      const nowIso = new Date().toISOString();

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
      setAdvances((prev) => [record, ...prev]);

      // Record cash outflow from safe automatically
      const txId = generateId('tx');
      const txRecord: Transaction = {
        id: txId,
        type: 'expense',
        category: 'سلفة موظف',
        amount,
        description: `سلفة للموظف ${emp.name}${record.reason ? ` - ${record.reason}` : ''}`,
        dateStr: dStr,
        referenceId: id,
        createdAt: nowIso,
      };
      setTransactions((prev) => [txRecord, ...prev]);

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
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${ownerId}/advances/${id}`);
        }
      }

      await triggerAlert(
        'صرف سلفة موظف',
        `تم صرف سلفة ${amount} ج.م للموظف ${emp.name} (تُخصم تلقائياً من الراتب)`,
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

  const value: AppContextValue = {
    activeSection,
    setActiveSection,
    user,
    authReady,
    cloudSynced,
    syncBusy,
    signInCloud,
    signOutCloud,
    uploadLocalToCloud,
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
    theme,
    nextInvoiceNumber,
    activeBanner,
    dismissBanner,
    showQuickExpense,
    setShowQuickExpense,
    showQuickAdvance,
    setShowQuickAdvance,
    addCategory,
    updateCategory,
    deleteCategory,
    addProduct,
    updateProduct,
    deleteProduct,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    payCustomerDebt,
    saveInvoice,
    addTransaction,
    deleteTransaction,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    recordCheckIn,
    recordCheckOut,
    updateAttendanceRecord,
    deleteAttendanceRecord,
    addAdvance,
    deleteAdvance,
    updateTheme,
    updateInvoiceConfig,
    toggleDarkMode,
    resetTheme,
    triggerAlert,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
