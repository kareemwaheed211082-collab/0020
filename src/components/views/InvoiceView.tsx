import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  History,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CustomerType, InvoiceItem, Product } from '../../types';
import {
  calculateInvoiceTotals,
  computeProductUnitPrice,
  formatCurrency,
  generateId,
  getCurrentTimeHHMM,
} from '../../utils/calculations';
import { shareInvoiceOnWhatsApp } from '../../utils/invoiceShare';
import type { InvoiceToolbarActions } from '../TopBar';
import { InvoicePrintable } from './InvoicePrintable';

interface InvoiceViewProps {
  registerToolbarActions: (actions: InvoiceToolbarActions | null) => void;
}

function makeBlankItem(): InvoiceItem {
  return {
    id: generateId('it'),
    name: '',
    size: '',
    unitPrice: 0,
    quantity: 1,
    total: 0,
  };
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({ registerToolbarActions }) => {
  const {
    products,
    customers,
    invoices,
    theme,
    todayStr,
    nextInvoiceNumber,
    saveInvoice,
    triggerAlert,
  } = useApp();

  const invoiceRef = useRef<HTMLDivElement>(null);

  const [invoiceNumber, setInvoiceNumber] = useState(nextInvoiceNumber);
  const [dateStr, setDateStr] = useState(todayStr);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('retail');
  const [sellerName, setSellerName] = useState('كريم');
  const [items, setItems] = useState<InvoiceItem[]>([makeBlankItem()]);
  const [discount, setDiscount] = useState<number>(0);
  const [paidInput, setPaidInput] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const totals = useMemo(() => {
    const sub = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitPrice) || 0) * Math.max(0, Number(it.quantity) || 0),
      0
    );
    const totalAfterDisc = Math.max(0, sub - Math.max(0, Number(discount) || 0));
    const effectivePaid = paidInput === '' ? totalAfterDisc : Number(paidInput) || 0;
    return calculateInvoiceTotals(items, discount, effectivePaid);
  }, [items, discount, paidInput]);

  const effectivePaidNumber = paidInput === '' ? totals.total : Math.max(0, Number(paidInput) || 0);

  const handleSelectExistingCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
      setCustomerAddress(found.address);
      setCustomerType(found.type);
      // Re-price any linked products automatically based on customer type!
      setItems((prev) =>
        prev.map((item) => {
          if (!item.productId) return item;
          const prod = products.find((p) => p.id === item.productId);
          if (!prod) return item;
          const nextPrice = computeProductUnitPrice(prod, found.type, item.widthCm, item.heightCm);
          return { ...item, unitPrice: nextPrice, total: nextPrice * item.quantity };
        })
      );
    }
  };

  const handleCustomerTypeChange = (type: CustomerType) => {
    setCustomerType(type);
    setItems((prev) =>
      prev.map((item) => {
        if (!item.productId) return item;
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) return item;
        const nextPrice = computeProductUnitPrice(prod, type, item.widthCm, item.heightCm);
        return { ...item, unitPrice: nextPrice, total: nextPrice * item.quantity };
      })
    );
  };

  const handleSelectProduct = (rowId: string, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const price = computeProductUnitPrice(prod, customerType, prod.widthCm, prod.heightCm);
    const sizeText =
      prod.unitType === 'cm' && prod.widthCm && prod.heightCm
        ? `${prod.widthCm}×${prod.heightCm} سم`
        : prod.defaultSize || '';
    setItems((prev) =>
      prev.map((it) =>
        it.id === rowId
          ? {
              ...it,
              productId: prod.id,
              name: prod.name,
              size: sizeText,
              widthCm: prod.widthCm,
              heightCm: prod.heightCm,
              unitPrice: price,
              total: price * it.quantity,
            }
          : it
      )
    );
  };

  const handleUpdateItem = (rowId: string, patch: Partial<InvoiceItem>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== rowId) return it;
        const merged = { ...it, ...patch };
        if (
          (patch.widthCm !== undefined || patch.heightCm !== undefined) &&
          merged.productId
        ) {
          const prod = products.find((p) => p.id === merged.productId) as Product | undefined;
          if (prod && prod.unitType === 'cm' && merged.widthCm && merged.heightCm) {
            merged.unitPrice = computeProductUnitPrice(
              prod,
              customerType,
              merged.widthCm,
              merged.heightCm
            );
            merged.size = `${merged.widthCm}×${merged.heightCm} سم`;
          }
        }
        merged.total = Math.round((Number(merged.unitPrice) || 0) * (Number(merged.quantity) || 0) * 100) / 100;
        return merged;
      })
    );
  };

  const handleNewInvoice = useCallback(() => {
    setInvoiceNumber(nextInvoiceNumber);
    setDateStr(todayStr);
    setSelectedCustomerId('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCustomerType('retail');
    setItems([makeBlankItem()]);
    setDiscount(0);
    setPaidInput('');
    setNotes('');
    setSavedNotice('');
  }, [nextInvoiceNumber, todayStr]);

  const handleSave = useCallback(async () => {
    const validItems = items.filter((i) => i.name.trim().length > 0 && i.quantity > 0);
    if (validItems.length === 0) {
      void triggerAlert('تنبيه الفاتورة', 'يرجى إضافة صنف واحد على الأقل قبل حفظ الفاتورة.', 'expense', false);
      return;
    }
    setSaving(true);
    try {
      const normalized = validItems.map((i) => ({
        ...i,
        unitPrice: Math.max(0, Number(i.unitPrice) || 0),
        quantity: Math.max(1, Number(i.quantity) || 1),
        total: Math.round((Number(i.unitPrice) || 0) * (Number(i.quantity) || 0) * 100) / 100,
      }));
      const saved = await saveInvoice({
        invoiceNumber,
        customerId: selectedCustomerId || undefined,
        customerName: customerName.trim() || 'عميل نقدي',
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        customerType,
        sellerName: sellerName.trim() || 'كريم',
        items: normalized,
        subtotal: totals.subtotal,
        discount: totals.discount,
        total: totals.total,
        paid: effectivePaidNumber,
        remaining: totals.remaining,
        dateStr,
        notes,
      });
      setSavedNotice(`تم حفظ الفاتورة ${saved.invoiceNumber} في قاعدة البيانات وتحديث حساب العميل.`);
      setInvoiceNumber(`KP-${Number(saved.invoiceNumber.replace(/\D/g, '') || 1000) + 1}`);
    } finally {
      setSaving(false);
    }
  }, [
    items,
    invoiceNumber,
    selectedCustomerId,
    customerName,
    customerPhone,
    customerAddress,
    customerType,
    sellerName,
    totals,
    effectivePaidNumber,
    dateStr,
    notes,
    saveInvoice,
    triggerAlert,
  ]);

  const handleWhatsApp = useCallback(async () => {
    if (!invoiceRef.current) return;
    setSharing(true);
    try {
      const res = await shareInvoiceOnWhatsApp({
        element: invoiceRef.current,
        invoiceNumber,
        customerName: customerName.trim() || 'عميلنا العزيز',
        customerPhone: customerPhone.trim(),
        total: totals.total,
        paid: effectivePaidNumber,
        remaining: totals.remaining,
      });
      void triggerAlert('مشاركة واتساب', res.message, res.status === 'error' ? 'expense' : 'income', false);
    } finally {
      setSharing(false);
    }
  }, [invoiceNumber, customerName, customerPhone, totals, effectivePaidNumber, triggerAlert]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  // Expose the 4 invoice actions cleanly to the Top Bar
  useEffect(() => {
    registerToolbarActions({
      onSave: () => void handleSave(),
      onNew: handleNewInvoice,
      onWhatsApp: () => void handleWhatsApp(),
      onPrint: handlePrint,
      saving,
      sharing,
    });
    return () => registerToolbarActions(null);
  }, [registerToolbarActions, handleSave, handleNewInvoice, handleWhatsApp, handlePrint, saving, sharing]);

  const loadPastInvoice = (invId: string) => {
    const inv = invoices.find((x) => x.id === invId);
    if (!inv) return;
    setInvoiceNumber(inv.invoiceNumber);
    setDateStr(inv.dateStr);
    setSelectedCustomerId(inv.customerId);
    setCustomerName(inv.customerName);
    setCustomerPhone(inv.customerPhone);
    setCustomerAddress(inv.customerAddress);
    setCustomerType(inv.customerType);
    setSellerName(inv.sellerName);
    setItems(inv.items.map((it) => ({ ...it })));
    setDiscount(inv.discount);
    setPaidInput(String(inv.paid));
    setNotes(inv.notes || '');
    setShowHistory(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            إنشاء فاتورة
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            أضف بيانات العميل والأصناف — تُحفظ الفاتورة تلقائياً في حساب العميل والخزنة اليومية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <History className="h-4 w-4" />
          <span>سجل الفواتير ({invoices.length})</span>
        </button>
      </div>

      {savedNotice && (
        <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {savedNotice}
        </div>
      )}

      {/* Optional Past Invoices Drawer */}
      {showHistory && (
        <div className="no-print kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">الفواتير المحفوظة</h3>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              إخفاء
            </button>
          </div>
          {invoices.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">لا توجد فواتير محفوظة بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 px-2">رقم الفاتورة</th>
                    <th className="py-2 px-2">العميل</th>
                    <th className="py-2 px-2">التاريخ</th>
                    <th className="py-2 px-2">الإجمالي</th>
                    <th className="py-2 px-2">المتبقي</th>
                    <th className="py-2 px-2 text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="kp-tabular py-2 px-2 font-bold">{inv.invoiceNumber}</td>
                      <td className="py-2 px-2 font-semibold">{inv.customerName}</td>
                      <td className="kp-tabular py-2 px-2 text-slate-500">{inv.dateStr}</td>
                      <td className="kp-tabular py-2 px-2 font-bold">{formatCurrency(inv.total)}</td>
                      <td className={`kp-tabular py-2 px-2 font-bold ${inv.remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {inv.remaining > 0 ? formatCurrency(inv.remaining) : 'مدفوعة'}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => loadPastInvoice(inv.id)}
                          className="rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                        >
                          عرض
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Main Split Workspace: Editor + Live A4 Preview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Form Editor */}
        <div className="no-print space-y-4 xl:col-span-6">
          {/* Customer & Invoice Info */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 kp-icon-color" />
                <h3 className="text-sm font-bold">بيانات الفاتورة والعميل</h3>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleCustomerTypeChange('retail')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    customerType === 'retail'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  قطاعي
                </button>
                <button
                  type="button"
                  onClick={() => handleCustomerTypeChange('wholesale')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    customerType === 'wholesale'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  جملة
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="pick-cust" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  اختيار سريع من العملاء المسجلين (اختياري)
                </label>
                <select
                  id="pick-cust"
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">— عميل جديد أو إدخال يدوي —</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.orderNumber}. {c.name} ({c.type === 'wholesale' ? 'جملة' : 'قطاعي'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-cust-name" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  اسم العميل
                </label>
                <input
                  id="inv-cust-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setSelectedCustomerId('');
                  }}
                  placeholder="مثال: أحمد محمود"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="inv-seller" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  البائع
                </label>
                <input
                  id="inv-seller"
                  type="text"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="inv-phone" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  رقم العميل (للواتساب)
                </label>
                <input
                  id="inv-phone"
                  type="tel"
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01012345678"
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="inv-num" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  رقم الفاتورة
                </label>
                <input
                  id="inv-num"
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="inv-address" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  عنوان العميل
                </label>
                <input
                  id="inv-address"
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="الشارع / المنطقة"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Items Editor */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold">الأصناف والكميات</h3>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, makeBlankItem()])}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
                style={{ backgroundColor: theme.accentColor }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة صنف</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const linkedProd = item.productId
                  ? products.find((p) => p.id === item.productId)
                  : undefined;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">صنف #{idx + 1}</span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                          aria-label={`حذف صنف ${idx + 1}`}
                          className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <select
                          aria-label={`اختيار منتج للصنف ${idx + 1}`}
                          value={item.productId || ''}
                          onChange={(e) => handleSelectProduct(item.id, e.target.value)}
                          className="mb-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          <option value="">اختر من المنتجات الجاهزة (أو اكتب بالأسفل)</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.defaultSize || ''} (
                              {customerType === 'wholesale'
                                ? `${p.wholesalePrice} جملة`
                                : `${p.retailPrice} قطاعي`}
                              )
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                          placeholder="اسم المنتج"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>

                      {linkedProd?.unitType === 'cm' ? (
                        <div className="sm:col-span-2 grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-0.5 block text-[11px] font-semibold text-slate-500">
                              العرض (سم)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={item.widthCm ?? ''}
                              onChange={(e) =>
                                handleUpdateItem(item.id, { widthCm: Number(e.target.value) || 0 })
                              }
                              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[11px] font-semibold text-slate-500">
                              الطول (سم)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={item.heightCm ?? ''}
                              onChange={(e) =>
                                handleUpdateItem(item.id, { heightCm: Number(e.target.value) || 0 })
                              }
                              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={item.size || ''}
                            onChange={(e) => handleUpdateItem(item.id, { size: e.target.value })}
                            placeholder="المقاس (مثال: A4 أو 50×70 سم)"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-0.5 block text-[11px] font-semibold text-slate-500">
                          سعر القطعة (ج.م)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleUpdateItem(item.id, { unitPrice: Number(e.target.value) || 0 })
                          }
                          className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-0.5 block text-[11px] font-semibold text-slate-500">
                          الكمية
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleUpdateItem(item.id, { quantity: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2 text-xs dark:border-slate-700">
                      <span className="text-slate-500">إجمالي الصنف</span>
                      <span className="kp-tabular font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals & Payment */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800">
            <h3 className="mb-3 text-sm font-bold">إجمالي الحساب والسداد</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="inv-discount" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  خصم (ج.م)
                </label>
                <input
                  id="inv-discount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="inv-paid" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  المدفوع الآن (اتركه فارغاً للدفع الكامل)
                </label>
                <input
                  id="inv-paid"
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidInput}
                  placeholder={String(totals.total)}
                  onChange={(e) => setPaidInput(e.target.value)}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="inv-notes" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  ملاحظات الفاتورة
                </label>
                <textarea
                  id="inv-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ميعاد التسليم أو أي تفاصيل خاصة"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">الإجمالي النهائي</div>
                <div className="kp-tabular text-lg font-extrabold text-slate-900 dark:text-white">
                  {formatCurrency(totals.total)}
                </div>
              </div>
              <div className="text-left">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">المتبقي (مديونية)</div>
                <div className={`kp-tabular text-base font-extrabold ${totals.remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {formatCurrency(totals.remaining)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Customizable A4 Preview */}
        <div className="print-only-full xl:col-span-6">
          <div className="no-print mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              معاينة حية للفاتورة (مقاس A4)
            </span>
            <span className="text-[11px] text-slate-400">
              يمكن تعديل التصميم والألوان من صفحة تحديد المظهر
            </span>
          </div>

          <InvoicePrintable
            containerRef={invoiceRef}
            config={theme.invoiceConfig}
            invoiceNumber={invoiceNumber}
            dateStr={dateStr}
            timeStr={getCurrentTimeHHMM()}
            customerName={customerName}
            customerPhone={customerPhone}
            customerAddress={customerAddress}
            customerType={customerType}
            sellerName={sellerName}
            items={items}
            subtotal={totals.subtotal}
            discount={totals.discount}
            total={totals.total}
            paid={effectivePaidNumber}
            remaining={totals.remaining}
            notes={notes}
          />
        </div>
      </div>
    </div>
  );
};
