import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  FileText,
  History,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CustomerType, InvoiceItem, Product } from '../../types';
import {
  buildWhatsAppInvoiceMessage,
  calculateInvoiceTotals,
  computeProductUnitPrice,
  DEFAULT_WHATSAPP_MESSAGE_TEMPLATE,
  filterCustomersByPrefix,
  findDuplicateInvoice,
  formatCurrency,
  generateId,
  getCurrentTimeHHMM,
  WHATSAPP_MESSAGE_PLACEHOLDERS,
} from '../../utils/calculations';
import { shareInvoiceOnWhatsApp } from '../../utils/invoiceShare';
import { getMaxPrintableHeightPx, PAPER_SIZES } from '../../utils/designSettings';
import { InvoicePrintable } from './InvoicePrintable';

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

export const InvoiceView: React.FC = () => {
  const {
    products,
    customers,
    invoices,
    deliveryZones,
    couriers,
    theme,
    invoiceStudio,
    newInvoiceRequestSeq,
    todayStr,
    nextInvoiceNumber,
    saveInvoice,
    updateInvoiceConfig,
    triggerAlert,
    setActiveSection,
    openInvoiceId,
    clearOpenInvoice,
  } = useApp();

  const invoiceRef = useRef<HTMLDivElement>(null);
  const waTextareaRef = useRef<HTMLTextAreaElement>(null);
  const savingLockRef = useRef(false);
  const customerPickerRef = useRef<HTMLDivElement>(null);

  const [invoiceNumber, setInvoiceNumber] = useState(nextInvoiceNumber);
  const [dateStr, setDateStr] = useState(todayStr);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('retail');
  const [sellerName, setSellerName] = useState('كريم');
  const [items, setItems] = useState<InvoiceItem[]>([makeBlankItem()]);
  const [discountInput, setDiscountInput] = useState<string>('');
  const [hasDelivery, setHasDelivery] = useState(false);
  const [deliveryZoneId, setDeliveryZoneId] = useState('');
  const [deliveryZoneName, setDeliveryZoneName] = useState('');
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>('');
  const [courierId, setCourierId] = useState('');
  const [paidInput, setPaidInput] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [duplicateNotice, setDuplicateNotice] = useState('');
  const [showWaEditor, setShowWaEditor] = useState(false);
  const [waTemplate, setWaTemplate] = useState<string>(
    theme.invoiceConfig.whatsappMessageTemplate || DEFAULT_WHATSAPP_MESSAGE_TEMPLATE
  );
  const [waTemplateDirty, setWaTemplateDirty] = useState(false);
  const [waSavedNotice, setWaSavedNotice] = useState(false);

  // Close searchable customer dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (customerPickerRef.current && !customerPickerRef.current.contains(e.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredCustomers = useMemo(
    () => filterCustomersByPrefix(customers, customerSearch),
    [customers, customerSearch]
  );

  useEffect(() => {
    if (!waTemplateDirty) {
      setWaTemplate(
        theme.invoiceConfig.whatsappMessageTemplate || DEFAULT_WHATSAPP_MESSAGE_TEMPLATE
      );
    }
  }, [theme.invoiceConfig.whatsappMessageTemplate, waTemplateDirty]);

  const selectedCourier = useMemo(
    () => couriers.find((c) => c.id === courierId),
    [couriers, courierId]
  );

  const discount = Math.max(0, Number(discountInput) || 0);
  const deliveryFee = Math.max(0, Number(deliveryFeeInput) || 0);
  const effectiveDeliveryFee = hasDelivery ? deliveryFee : 0;

  const totals = useMemo(() => {
    const sub = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitPrice) || 0) * Math.max(0, Number(it.quantity) || 0),
      0
    );
    const totalAfterDisc =
      Math.max(0, sub - discount) + effectiveDeliveryFee;
    const effectivePaid = paidInput === '' ? totalAfterDisc : Number(paidInput) || 0;
    return calculateInvoiceTotals(items, discount, effectivePaid, effectiveDeliveryFee);
  }, [items, discount, paidInput, effectiveDeliveryFee]);

  const effectivePaidNumber = paidInput === '' ? totals.total : Math.max(0, Number(paidInput) || 0);

  const handleSelectExistingCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setCustomerSearch(found.name);
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
      setCustomerAddress(found.address);
      setCustomerType(found.type);
      setCustomerDropdownOpen(false);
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
    } else {
      setCustomerSearch('');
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

  const handleSelectDeliveryZone = (zoneId: string) => {
    setDeliveryZoneId(zoneId);
    const zone = deliveryZones.find((z) => z.id === zoneId);
    if (zone) {
      setDeliveryZoneName(zone.name);
      setDeliveryFeeInput(zone.price > 0 ? String(zone.price) : '');
    } else {
      setDeliveryZoneName('');
      setDeliveryFeeInput('');
    }
  };

  const handleNewInvoice = useCallback(() => {
    setInvoiceNumber(nextInvoiceNumber);
    setDateStr(todayStr);
    setSelectedCustomerId('');
    setCustomerSearch('');
    setCustomerDropdownOpen(false);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCustomerType('retail');
    setItems([makeBlankItem()]);
    setDiscountInput('');
    setHasDelivery(false);
    setDeliveryZoneId('');
    setDeliveryZoneName('');
    setDeliveryFeeInput('');
    setCourierId('');
    setPaidInput('');
    setNotes('');
    setSavedNotice('');
    setDuplicateNotice('');
  }, [nextInvoiceNumber, todayStr]);

  const lastNewInvoiceSeqRef = useRef(0);
  useEffect(() => {
    if (newInvoiceRequestSeq > 0 && newInvoiceRequestSeq !== lastNewInvoiceSeqRef.current) {
      lastNewInvoiceSeqRef.current = newInvoiceRequestSeq;
      handleNewInvoice();
    }
  }, [newInvoiceRequestSeq, handleNewInvoice]);

  const normalizedItemsForCheck = useMemo(
    () =>
      items
        .filter((i) => i.name.trim().length > 0)
        .map((i) => {
          const qty = Math.max(1, Number(i.quantity) || 1);
          const price = Math.max(0, Number(i.unitPrice) || 0);
          return {
            ...i,
            unitPrice: price,
            quantity: qty,
            total: Math.round(price * qty * 100) / 100,
          };
        }),
    [items]
  );

  const duplicateMatch = useMemo(() => {
    if (normalizedItemsForCheck.length === 0) return null;
    return findDuplicateInvoice(invoices, {
      invoiceNumber,
      customerName: customerName.trim() || 'عميل نقدي',
      customerPhone: customerPhone.trim(),
      customerType,
      dateStr,
      discount: totals.discount,
      hasDelivery,
      deliveryFee: effectiveDeliveryFee,
      total: totals.total,
      paid: effectivePaidNumber,
      items: normalizedItemsForCheck,
    });
  }, [
    invoices,
    invoiceNumber,
    customerName,
    customerPhone,
    customerType,
    dateStr,
    totals,
    hasDelivery,
    effectiveDeliveryFee,
    effectivePaidNumber,
    normalizedItemsForCheck,
  ]);

  const handleSave = useCallback(async () => {
    // Synchronous mutex prevents rapid double-click / double-tap duplicate saves
    if (savingLockRef.current) return;

    const validItems = normalizedItemsForCheck;
    if (validItems.length === 0) {
      void triggerAlert('تنبيه الفاتورة', 'يرجى إضافة صنف واحد على الأقل قبل حفظ الفاتورة.', 'expense', false);
      return;
    }

    if (duplicateMatch) {
      const msg =
        duplicateMatch.reason === 'number'
          ? `رقم الفاتورة (${invoiceNumber.trim()}) مسجل مسبقاً — اضغط «فاتورة جديدة» لإنشاء فاتورة برقم جديد.`
          : `هذه الفاتورة مسجلة بالفعل بنفس البيانات برقم (${duplicateMatch.invoice.invoiceNumber}) — لا يمكن تسجيلها مرتين. اضغط «فاتورة جديدة» للبدء من جديد.`;
      setDuplicateNotice(msg);
      void triggerAlert('منع تكرار الفاتورة', msg, 'expense', false);
      return;
    }

    savingLockRef.current = true;
    setSaving(true);
    setDuplicateNotice('');
    try {
      const result = await saveInvoice({
        invoiceNumber,
        customerId: selectedCustomerId || undefined,
        customerName: customerName.trim() || 'عميل نقدي',
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        customerType,
        sellerName: sellerName.trim() || 'كريم',
        items: validItems,
        subtotal: totals.subtotal,
        discount: totals.discount,
        hasDelivery,
        deliveryZoneId: hasDelivery ? deliveryZoneId || undefined : undefined,
        deliveryZoneName: hasDelivery ? deliveryZoneName.trim() || undefined : undefined,
        deliveryFee: effectiveDeliveryFee,
        courierId: hasDelivery && selectedCourier ? selectedCourier.id : undefined,
        courierName: hasDelivery && selectedCourier ? selectedCourier.name : undefined,
        courierPhone: hasDelivery && selectedCourier ? selectedCourier.phone : undefined,
        total: totals.total,
        paid: effectivePaidNumber,
        remaining: totals.remaining,
        dateStr,
        notes,
      });

      if (result.status === 'duplicate') {
        const msg =
          result.reason === 'number'
            ? `رقم الفاتورة (${invoiceNumber.trim()}) مسجل مسبقاً — لم يتم حفظها مرتين.`
            : result.existingInvoice
            ? `هذه الفاتورة مسجلة بالفعل بنفس البيانات برقم (${result.existingInvoice.invoiceNumber}) — لم يتم حفظها مرتين.`
            : 'جاري حفظ الفاتورة بالفعل، يرجى الانتظار.';
        setDuplicateNotice(msg);
        return;
      }

      const saved = result.invoice;
      const dateSuffix = saved.dateStr !== todayStr ? ` بتاريخ ${saved.dateStr}` : '';
      // Keep the saved invoiceNumber on screen so printing & WhatsApp match the saved invoice!
      setInvoiceNumber(saved.invoiceNumber);
      setSavedNotice(
        saved.paid > 0
          ? `تم حفظ الفاتورة ${saved.invoiceNumber}${dateSuffix} مرة واحدة بنجاح وإضافة ${formatCurrency(saved.paid)} تلقائياً إلى دخل حسابات المطبعة.`
          : `تم حفظ الفاتورة الآجلة ${saved.invoiceNumber}${dateSuffix} مرة واحدة بنجاح في سجل الفواتير وحساب العميل.`
      );
    } finally {
      savingLockRef.current = false;
      setSaving(false);
    }
  }, [
    normalizedItemsForCheck,
    duplicateMatch,
    invoiceNumber,
    selectedCustomerId,
    customerName,
    customerPhone,
    customerAddress,
    customerType,
    sellerName,
    hasDelivery,
    deliveryZoneId,
    deliveryZoneName,
    effectiveDeliveryFee,
    selectedCourier,
    totals,
    effectivePaidNumber,
    dateStr,
    todayStr,
    notes,
    saveInvoice,
    triggerAlert,
  ]);

  const renderedWhatsAppMessage = useMemo(
    () =>
      buildWhatsAppInvoiceMessage(waTemplate, {
        invoiceNumber,
        customerName: customerName.trim() || 'عميلنا العزيز',
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        dateStr,
        deliveryFee: effectiveDeliveryFee,
        total: totals.total,
        paid: effectivePaidNumber,
        remaining: totals.remaining,
      }),
    [
      waTemplate,
      invoiceNumber,
      customerName,
      customerPhone,
      customerAddress,
      dateStr,
      effectiveDeliveryFee,
      totals.total,
      effectivePaidNumber,
      totals.remaining,
    ]
  );

  const handleInsertWaPlaceholder = useCallback((token: string) => {
    const el = waTextareaRef.current;
    if (!el) {
      setWaTemplate((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${token}`);
      setWaTemplateDirty(true);
      return;
    }
    const start = el.selectionStart ?? waTemplate.length;
    const end = el.selectionEnd ?? waTemplate.length;
    const next = waTemplate.slice(0, start) + token + waTemplate.slice(end);
    setWaTemplate(next);
    setWaTemplateDirty(true);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  }, [waTemplate]);

  const handleSaveDefaultWaTemplate = useCallback(() => {
    const cleaned = waTemplate.trim() || DEFAULT_WHATSAPP_MESSAGE_TEMPLATE;
    setWaTemplate(cleaned);
    updateInvoiceConfig({ whatsappMessageTemplate: cleaned });
    setWaTemplateDirty(false);
    setWaSavedNotice(true);
    void triggerAlert('رسالة واتساب', 'تم حفظ نص رسالة واتساب كرسالة افتراضية لجميع الفواتير.', 'income', false);
    setTimeout(() => setWaSavedNotice(false), 3000);
  }, [waTemplate, updateInvoiceConfig, triggerAlert]);

  const handleResetWaTemplate = useCallback(() => {
    setWaTemplate(DEFAULT_WHATSAPP_MESSAGE_TEMPLATE);
    setWaTemplateDirty(true);
  }, []);

  const handleWhatsApp = useCallback(async () => {
    if (!invoiceRef.current) return;
    setSharing(true);
    try {
      const res = await shareInvoiceOnWhatsApp({
        element: invoiceRef.current,
        invoiceNumber,
        customerName: customerName.trim() || 'عميلنا العزيز',
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        dateStr,
        deliveryFee: effectiveDeliveryFee,
        total: totals.total,
        paid: effectivePaidNumber,
        remaining: totals.remaining,
        customMessage: renderedWhatsAppMessage,
      });
      void triggerAlert('مشاركة واتساب', res.message, res.status === 'error' ? 'expense' : 'income', false);
    } finally {
      setSharing(false);
    }
  }, [
    invoiceNumber,
    customerName,
    customerPhone,
    customerAddress,
    dateStr,
    effectiveDeliveryFee,
    totals,
    effectivePaidNumber,
    renderedWhatsAppMessage,
    triggerAlert,
  ]);

  const applySinglePagePrintFit = useCallback(() => {
    const el = invoiceRef.current;
    if (!el) return;
    const style = el.style as CSSStyleDeclaration & { zoom?: string };
    style.zoom = '';
    const maxPrintablePx = getMaxPrintableHeightPx(invoiceStudio);
    const height = el.scrollHeight;
    if (height > maxPrintablePx) {
      const ratio = Math.max(0.42, Math.floor((maxPrintablePx / height) * 100) / 100);
      style.zoom = String(ratio);
    }
  }, [invoiceStudio]);

  const clearSinglePagePrintFit = useCallback(() => {
    const el = invoiceRef.current;
    if (!el) return;
    const style = el.style as CSSStyleDeclaration & { zoom?: string };
    style.zoom = '';
  }, []);

  useEffect(() => {
    window.addEventListener('beforeprint', applySinglePagePrintFit);
    window.addEventListener('afterprint', clearSinglePagePrintFit);
    return () => {
      window.removeEventListener('beforeprint', applySinglePagePrintFit);
      window.removeEventListener('afterprint', clearSinglePagePrintFit);
    };
  }, [applySinglePagePrintFit, clearSinglePagePrintFit]);

  const handlePrint = useCallback(() => {
    applySinglePagePrintFit();
    window.print();
    setTimeout(clearSinglePagePrintFit, 400);
  }, [applySinglePagePrintFit, clearSinglePagePrintFit]);

  const loadPastInvoice = useCallback((invId: string) => {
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
    setDiscountInput(inv.discount > 0 ? String(inv.discount) : '');
    setHasDelivery(Boolean(inv.hasDelivery));
    setDeliveryZoneId(inv.deliveryZoneId || '');
    setDeliveryZoneName(inv.deliveryZoneName || '');
    setDeliveryFeeInput(inv.deliveryFee && inv.deliveryFee > 0 ? String(inv.deliveryFee) : '');
    setCourierId(inv.courierId || '');
    setPaidInput(String(inv.paid));
    setNotes(inv.notes || '');
    setShowHistory(false);
  }, [invoices]);

  useEffect(() => {
    if (!openInvoiceId) return;
    loadPastInvoice(openInvoiceId);
    clearOpenInvoice();
  }, [openInvoiceId, loadPastInvoice, clearOpenInvoice]);

  return (
    <div className="kp-print-container space-y-5 print:space-y-0">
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
          onClick={() => setActiveSection('invoices')}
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

      {duplicateNotice && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{duplicateNotice}</span>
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
      <div className="kp-print-grid grid grid-cols-1 gap-5 xl:grid-cols-12 print:block print:gap-0">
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
              <div className="sm:col-span-2 relative" ref={customerPickerRef}>
                <label htmlFor="pick-cust" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  اختيار سريع من العملاء المسجلين (اكتب أول حرف للبحث)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="pick-cust"
                    type="text"
                    role="combobox"
                    aria-expanded={customerDropdownOpen}
                    aria-autocomplete="list"
                    aria-controls="customer-prefix-listbox"
                    autoComplete="off"
                    value={customerSearch}
                    onFocus={() => setCustomerDropdownOpen(true)}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setCustomerDropdownOpen(true);
                      if (!e.target.value.trim()) {
                        setSelectedCustomerId('');
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setCustomerDropdownOpen(false);
                      } else if (e.key === 'Enter' && customerDropdownOpen && filteredCustomers.length > 0) {
                        e.preventDefault();
                        handleSelectExistingCustomer(filteredCustomers[0].id);
                      }
                    }}
                    placeholder="اكتب أول حرف من اسم العميل أو رقم الهاتف..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-16 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="absolute left-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                    {(customerSearch || selectedCustomerId) && (
                      <button
                        type="button"
                        aria-label="مسح بحث العميل"
                        onClick={() => {
                          setCustomerSearch('');
                          setSelectedCustomerId('');
                          setCustomerDropdownOpen(true);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="إظهار قائمة العملاء"
                      onClick={() => setCustomerDropdownOpen((prev) => !prev)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {customerDropdownOpen && (
                  <div
                    id="customer-prefix-listbox"
                    role="listbox"
                    className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={!selectedCustomerId}
                      onClick={() => {
                        setSelectedCustomerId('');
                        setCustomerSearch('');
                        setCustomerDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <span>— عميل جديد أو إدخال يدوي —</span>
                    </button>
                    {filteredCustomers.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-slate-400">
                        لا يوجد عميل يبدأ بـ «{customerSearch.trim()}»
                      </div>
                    ) : (
                      filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected={selectedCustomerId === c.id}
                          onClick={() => handleSelectExistingCustomer(c.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs transition ${
                            selectedCustomerId === c.id
                              ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="kp-tabular font-semibold text-slate-400">{c.orderNumber}. </span>
                            <span className="font-bold">{c.name}</span>
                            {c.phone && (
                              <span className="kp-tabular mr-2 text-[11px] text-slate-400" dir="ltr">
                                {c.phone}
                              </span>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              c.type === 'wholesale'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {c.type === 'wholesale' ? 'جملة' : 'قطاعي'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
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

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="inv-date" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    تاريخ الفاتورة
                  </label>
                  {dateStr !== todayStr && (
                    <button
                      type="button"
                      onClick={() => setDateStr(todayStr)}
                      className="text-[10px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      إرجاع لليوم
                    </button>
                  )}
                </div>
                <input
                  id="inv-date"
                  type="date"
                  value={dateStr}
                  max={todayStr}
                  onChange={(e) => setDateStr(e.target.value || todayStr)}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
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

              {dateStr !== todayStr && (
                <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                  تنبيه: هذه الفاتورة ستُسجل بتاريخ سابق ({dateStr}) في سجل الفواتير ودخل نفس التاريخ.
                </div>
              )}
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
                              value={item.widthCm ? item.widthCm : ''}
                              placeholder="العرض"
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  widthCm: e.target.value === '' ? undefined : Number(e.target.value) || undefined,
                                })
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
                              value={item.heightCm ? item.heightCm : ''}
                              placeholder="الطول"
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  heightCm: e.target.value === '' ? undefined : Number(e.target.value) || undefined,
                                })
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
                          value={item.unitPrice === 0 ? '' : item.unitPrice}
                          placeholder="اكتب السعر"
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              unitPrice: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0),
                            })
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
                          value={item.quantity === 0 ? '' : item.quantity}
                          placeholder="1"
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              quantity: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0),
                            })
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

          {/* Delivery & Courier Section */}
          <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="inv-has-delivery"
                className="flex cursor-pointer items-center gap-2.5 text-sm font-bold"
              >
                <input
                  id="inv-has-delivery"
                  type="checkbox"
                  checked={hasDelivery}
                  onChange={(e) => setHasDelivery(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#637EE7] focus:ring-[#637EE7]"
                />
                <Truck className="h-4 w-4 kp-icon-color" />
                <span>إضافة توصيل للفاتورة</span>
              </label>

              {hasDelivery && effectiveDeliveryFee > 0 && (
                <span className="kp-tabular text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                  + {formatCurrency(effectiveDeliveryFee)}
                </span>
              )}
            </div>

            {hasDelivery && (
              <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <label
                    htmlFor="inv-delivery-zone"
                    className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    منطقة التوصيل
                  </label>
                  <select
                    id="inv-delivery-zone"
                    value={deliveryZoneId}
                    onChange={(e) => handleSelectDeliveryZone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">— اختر المنطقة —</option>
                    {deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.price} ج.م)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inv-delivery-fee"
                    className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    سعر التوصيل (ج.م)
                  </label>
                  <input
                    id="inv-delivery-fee"
                    type="number"
                    min="0"
                    step="0.5"
                    value={deliveryFeeInput}
                    placeholder="اكتب سعر التوصيل"
                    onChange={(e) => setDeliveryFeeInput(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="inv-courier"
                    className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    المندوب المستلم للأوردر
                  </label>
                  <select
                    id="inv-courier"
                    value={courierId}
                    onChange={(e) => setCourierId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">— اختر المندوب —</option>
                    {couriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.phone ? ` — ${c.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCourier && (
                  <div className="sm:col-span-2 rounded-xl bg-indigo-50/80 px-3 py-2 text-xs font-semibold text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                    المندوب المحدد: <strong>{selectedCourier.name}</strong>
                    {selectedCourier.phone && (
                      <span className="kp-tabular mr-2" dir="ltr">
                        ({selectedCourier.phone})
                      </span>
                    )}
                    — سيُضاف الأوردر تلقائياً إلى تقرير المندوب لهذا الشهر.
                  </div>
                )}
              </div>
            )}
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
                  value={discountInput}
                  placeholder="اكتب الخصم"
                  onChange={(e) => setDiscountInput(e.target.value)}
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
              معاينة حية للفاتورة ({PAPER_SIZES[invoiceStudio.paperSize]?.label || invoiceStudio.paperSize})
            </span>
            <span className="text-[11px] text-slate-400">
              يمكن تعديل التصميم والألوان من صفحة تحديد المظهر
            </span>
          </div>

          <InvoicePrintable
            containerRef={invoiceRef}
            config={theme.invoiceConfig}
            studio={invoiceStudio}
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
            hasDelivery={hasDelivery}
            deliveryZoneName={deliveryZoneName}
            deliveryFee={effectiveDeliveryFee}
            courierName={selectedCourier?.name}
            courierPhone={selectedCourier?.phone}
            total={totals.total}
            paid={effectivePaidNumber}
            remaining={totals.remaining}
            notes={notes}
          />
        </div>
      </div>

      {/* Bottom Action Bar — placed below the invoice after finishing */}
      <div className="no-print kp-app-surface rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
            بعد إنهاء الفاتورة
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowWaEditor((prev) => !prev)}
              aria-expanded={showWaEditor}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>تخصيص رسالة واتساب</span>
              {showWaEditor ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <span className="kp-tabular text-xs font-extrabold text-slate-900 dark:text-white">
              الإجمالي: {formatCurrency(totals.total)}
            </span>
          </div>
        </div>

        {showWaEditor && (
          <div className="mb-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="wa-message-editor"
                className="text-xs font-extrabold text-slate-800 dark:text-slate-100"
              >
                نص الرسالة المرسلة على واتساب مع الفاتورة
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetWaTemplate}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>إعادة للافتراضي</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveDefaultWaTemplate}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-700"
                >
                  {waSavedNotice ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
                  <span>{waSavedNotice ? 'تم الحفظ كافتراضية' : 'حفظ كرسالة افتراضية'}</span>
                </button>
              </div>
            </div>

            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                إدراج متغير تلقائي:
              </span>
              {WHATSAPP_MESSAGE_PLACEHOLDERS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => handleInsertWaPlaceholder(item.token)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div>
                <textarea
                  ref={waTextareaRef}
                  id="wa-message-editor"
                  rows={5}
                  value={waTemplate}
                  onChange={(e) => {
                    setWaTemplate(e.target.value);
                    setWaTemplateDirty(true);
                  }}
                  placeholder="اكتب الرسالة التي تريد إرسالها مع الفاتورة..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  يمكنك كتابة أي نص حر أو استخدام المتغيرات مثل {'{العميل}'} و{'{الاجمالي}'} لتُستبدل تلقائياً.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <div className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  معاينة الرسالة النهائية لهذه الفاتورة:
                </div>
                <pre
                  data-testid="wa-message-preview"
                  className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-800 dark:text-slate-100"
                >
                  {renderedWhatsAppMessage}
                </pre>
              </div>
            </div>
          </div>
        )}

        {duplicateMatch && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {duplicateMatch.reason === 'number'
                ? `رقم الفاتورة (${invoiceNumber.trim()}) مسجل بالفعل في سجل الفواتير — اضغط «فاتورة جديدة» لإصدار فاتورة أخرى.`
                : `هذه الفاتورة مسجلة بالفعل بنفس البيانات برقم (${duplicateMatch.invoice.invoiceNumber}) — لا يمكن حفظها مرتين.`}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <button
            type="button"
            disabled={saving || Boolean(duplicateMatch)}
            onClick={() => void handleSave()}
            className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-sm transition sm:flex-none sm:px-6 sm:text-sm ${
              duplicateMatch
                ? 'cursor-not-allowed bg-slate-400 dark:bg-slate-700'
                : 'hover:opacity-90 disabled:opacity-60'
            }`}
            style={!duplicateMatch ? { backgroundColor: theme.accentColor } : undefined}
          >
            {duplicateMatch ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>
              {saving
                ? 'جاري الحفظ...'
                : duplicateMatch
                ? 'الفاتورة مسجلة مسبقاً'
                : 'حفظ الفاتورة'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleNewInvoice}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50 sm:flex-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>فاتورة جديدة</span>
          </button>

          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleWhatsApp()}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-60 sm:flex-none sm:text-sm"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{sharing ? 'جاري التجهيز...' : 'نسخ وإرسال واتساب'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50 sm:flex-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة A4</span>
          </button>
        </div>
      </div>
    </div>
  );
};
