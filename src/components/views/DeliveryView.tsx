import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Courier, DeliveryZone } from '../../types';
import { computeCourierMonthlyStats, formatCurrency } from '../../utils/calculations';
import {
  parseZoneRows,
  planZoneImport,
  type ParsedZoneRow,
} from '../../utils/excelParsers';
import { ExcelImportExportModal } from '../modals/ExcelImportExportModal';

type DeliveryTab = 'zones' | 'couriers';

export const DeliveryView: React.FC = () => {
  const {
    deliveryZones,
    couriers,
    invoices,
    monthKey,
    theme,
    addDeliveryZone,
    updateDeliveryZone,
    deleteDeliveryZone,
    importDeliveryZones,
    addCourier,
    updateCourier,
    deleteCourier,
  } = useApp();

  const [tab, setTab] = useState<DeliveryTab>('zones');
  const [selectedMonth, setSelectedMonth] = useState(monthKey);
  const [expandedCourierId, setExpandedCourierId] = useState<string | null>(null);
  const [showExcelModal, setShowExcelModal] = useState(false);

  // Zone form
  const [showZoneForm, setShowZoneForm] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zName, setZName] = useState('');
  const [zPrice, setZPrice] = useState('');
  const [zNotes, setZNotes] = useState('');

  // Courier form
  const [showCourierForm, setShowCourierForm] = useState(false);
  const [editingCourierId, setEditingCourierId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cNotes, setCNotes] = useState('');

  const resetZoneForm = () => {
    setEditingZoneId(null);
    setZName('');
    setZPrice('');
    setZNotes('');
    setShowZoneForm(false);
  };

  const openEditZone = (zone: DeliveryZone) => {
    setEditingZoneId(zone.id);
    setZName(zone.name);
    setZPrice(String(zone.price));
    setZNotes(zone.notes || '');
    setShowZoneForm(true);
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zName.trim()) return;
    const payload = {
      name: zName.trim(),
      price: Math.max(0, Number(zPrice) || 0),
      notes: zNotes.trim(),
    };
    if (editingZoneId) {
      await updateDeliveryZone(editingZoneId, payload);
    } else {
      await addDeliveryZone(payload);
    }
    resetZoneForm();
  };

  const resetCourierForm = () => {
    setEditingCourierId(null);
    setCName('');
    setCPhone('');
    setCNotes('');
    setShowCourierForm(false);
  };

  const openEditCourier = (courier: Courier) => {
    setEditingCourierId(courier.id);
    setCName(courier.name);
    setCPhone(courier.phone);
    setCNotes(courier.notes || '');
    setShowCourierForm(true);
  };

  const handleSaveCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const payload = {
      name: cName.trim(),
      phone: cPhone.trim(),
      notes: cNotes.trim(),
    };
    if (editingCourierId) {
      await updateCourier(editingCourierId, payload);
    } else {
      await addCourier(payload);
    }
    resetCourierForm();
  };

  const courierStatsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeCourierMonthlyStats>>();
    for (const c of couriers) {
      map.set(c.id, computeCourierMonthlyStats(c, invoices, selectedMonth));
    }
    return map;
  }, [couriers, invoices, selectedMonth]);

  const monthTotals = useMemo(() => {
    let totalOrders = 0;
    let totalFees = 0;
    courierStatsMap.forEach((st) => {
      totalOrders += st.ordersCount;
      totalFees += st.deliveryFeesTotal;
    });
    return { totalOrders, totalFees: Math.round(totalFees * 100) / 100 };
  }, [courierStatsMap]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            التوصيل والمناطق والمناديب
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            سجّل أسعار التوصيل حسب المنطقة وأسماء المناديب — تُحتسب الطلبات الشهرية تلقائياً من الفواتير.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'zones' ? (
            <>
              <button
                type="button"
                onClick={() => setShowExcelModal(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>استيراد وتصدير Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetZoneForm();
                  setShowZoneForm(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                style={{ backgroundColor: theme.accentColor }}
              >
                <Plus className="h-4 w-4" />
                <span>إضافة منطقة</span>
              </button>
            </>
          ) : (
            <>
              <input
                type="month"
                aria-label="اختيار الشهر لتقرير المناديب"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="kp-tabular rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  resetCourierForm();
                  setShowCourierForm(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                style={{ backgroundColor: theme.accentColor }}
              >
                <UserPlus className="h-4 w-4" />
                <span>إضافة مندوب</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">المناطق المسجلة</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold">{deliveryZones.length}</div>
        </div>
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">المناديب المسجلين</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold">{couriers.length}</div>
        </div>
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">توصيلات شهر {selectedMonth}</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {monthTotals.totalOrders}
          </div>
        </div>
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">إجمالي رسوم التوصيل</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(monthTotals.totalFees)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex w-fit items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('zones')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
            tab === 'zones'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>المناطق والأسعار ({deliveryZones.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('couriers')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
            tab === 'couriers'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Truck className="h-3.5 w-3.5" />
          <span>المناديب وتقارير الشهر ({couriers.length})</span>
        </button>
      </div>

      {/* Zone Form */}
      {tab === 'zones' && showZoneForm && (
        <form
          onSubmit={(e) => void handleSaveZone(e)}
          className="kp-app-surface rounded-2xl border border-slate-200 p-5 shadow-sm dark:border-slate-800"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">
              {editingZoneId ? 'تعديل منطقة توصيل' : 'إضافة منطقة توصيل جديدة'}
            </h3>
            <button
              type="button"
              onClick={resetZoneForm}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="zone-name" className="mb-1 block text-xs font-bold">
                اسم المنطقة
              </label>
              <input
                id="zone-name"
                type="text"
                required
                value={zName}
                onChange={(e) => setZName(e.target.value)}
                placeholder="مثال: مدينة نصر"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="zone-price" className="mb-1 block text-xs font-bold">
                سعر التوصيل (ج.م)
              </label>
              <input
                id="zone-price"
                type="number"
                min="0"
                step="0.5"
                required
                value={zPrice}
                onChange={(e) => setZPrice(e.target.value)}
                placeholder="50"
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="zone-notes" className="mb-1 block text-xs font-bold">
                ملاحظات (اختياري)
              </label>
              <input
                id="zone-notes"
                type="text"
                value={zNotes}
                onChange={(e) => setZNotes(e.target.value)}
                placeholder="مدة التوصيل أو تفاصيل"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              {editingZoneId ? 'حفظ التعديلات' : 'حفظ المنطقة'}
            </button>
            <button
              type="button"
              onClick={resetZoneForm}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: Delivery Zones Table */}
      {tab === 'zones' && (
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          {deliveryZones.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              لا توجد مناطق توصيل مسجلة بعد — أضف أول منطقة من الزر بالأعلى.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">اسم المنطقة</th>
                    <th className="py-2.5 px-3">ملاحظات</th>
                    <th className="py-2.5 px-3 text-left">سعر التوصيل</th>
                    <th className="py-2.5 px-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {deliveryZones.map((zone, idx) => (
                    <tr key={zone.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="kp-tabular py-3 px-3 text-xs text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-3 font-bold">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 kp-icon-color" />
                          <span>{zone.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400">
                        {zone.notes || '—'}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-left font-extrabold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(zone.price)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditZone(zone)}
                            aria-label={`تعديل ${zone.name}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDeliveryZone(zone.id)}
                            aria-label={`حذف ${zone.name}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Courier Form */}
      {tab === 'couriers' && showCourierForm && (
        <form
          onSubmit={(e) => void handleSaveCourier(e)}
          className="kp-app-surface rounded-2xl border border-slate-200 p-5 shadow-sm dark:border-slate-800"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">
              {editingCourierId ? 'تعديل بيانات المندوب' : 'إضافة مندوب توصيل جديد'}
            </h3>
            <button
              type="button"
              onClick={resetCourierForm}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="courier-name" className="mb-1 block text-xs font-bold">
                اسم المندوب
              </label>
              <input
                id="courier-name"
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="مثال: سعيد فتحي"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="courier-phone" className="mb-1 block text-xs font-bold">
                رقم الهاتف
              </label>
              <input
                id="courier-phone"
                type="tel"
                dir="ltr"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                placeholder="01012345678"
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="courier-notes" className="mb-1 block text-xs font-bold">
                ملاحظات (اختياري)
              </label>
              <input
                id="courier-notes"
                type="text"
                value={cNotes}
                onChange={(e) => setCNotes(e.target.value)}
                placeholder="خط السير أو وسيلة النقل"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              {editingCourierId ? 'حفظ التعديلات' : 'حفظ المندوب'}
            </button>
            <button
              type="button"
              onClick={resetCourierForm}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: Couriers & Monthly Stats */}
      {tab === 'couriers' && (
        <div className="space-y-4">
          {couriers.length === 0 ? (
            <div className="kp-app-surface rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400 dark:border-slate-800">
              لا يوجد مناديب مسجلون بعد — أضف أول مندوب لمتابعة طلباته الشهرية.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {couriers.map((courier) => {
                const stats = courierStatsMap.get(courier.id) || {
                  ordersCount: 0,
                  deliveryFeesTotal: 0,
                  ordersValueTotal: 0,
                  orders: [],
                };
                const isExpanded = expandedCourierId === courier.id;

                return (
                  <div
                    key={courier.id}
                    className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                          <Truck className="h-4 w-4 shrink-0 kp-icon-color" />
                          <span>{courier.name}</span>
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span className="kp-tabular" dir="ltr">
                            {courier.phone || 'بدون رقم'}
                          </span>
                          {courier.notes ? <span>· {courier.notes}</span> : null}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditCourier(courier)}
                          aria-label={`تعديل ${courier.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCourier(courier.id)}
                          aria-label={`حذف ${courier.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                        <div className="text-[11px] text-slate-500">أوردرات الشهر</div>
                        <div className="kp-tabular mt-0.5 text-base font-extrabold text-indigo-600 dark:text-indigo-400">
                          {stats.ordersCount}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                        <div className="text-[11px] text-slate-500">إجمالي التوصيل</div>
                        <div className="kp-tabular mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(stats.deliveryFeesTotal)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                        <div className="text-[11px] text-slate-500">قيمة الفواتير</div>
                        <div className="kp-tabular mt-0.5 text-sm font-bold">
                          {formatCurrency(stats.ordersValueTotal)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedCourierId(isExpanded ? null : courier.id)}
                      className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <span>عرض تفاصيل أوردرات شهر {selectedMonth} ({stats.orders.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        {stats.orders.length === 0 ? (
                          <p className="py-5 text-center text-xs text-slate-400">
                            لا توجد أوردرات توصيل مسجلة لهذا المندوب في شهر {selectedMonth}.
                          </p>
                        ) : (
                          <table className="w-full text-right text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                                <th className="py-2 px-2.5">الفاتورة</th>
                                <th className="py-2 px-2.5">العميل</th>
                                <th className="py-2 px-2.5">المنطقة</th>
                                <th className="py-2 px-2.5">التاريخ</th>
                                <th className="py-2 px-2.5 text-left">رسوم التوصيل</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {stats.orders.map((inv) => (
                                <tr key={inv.id}>
                                  <td className="kp-tabular py-2 px-2.5 font-bold">
                                    {inv.invoiceNumber}
                                  </td>
                                  <td className="py-2 px-2.5">{inv.customerName}</td>
                                  <td className="py-2 px-2.5">{inv.deliveryZoneName || '—'}</td>
                                  <td className="kp-tabular py-2 px-2.5 text-slate-500">
                                    {inv.dateStr}
                                  </td>
                                  <td className="kp-tabular py-2 px-2.5 text-left font-bold text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(Number(inv.deliveryFee) || 0)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ExcelImportExportModal<ParsedZoneRow>
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        title="استيراد وتصدير المناطق والأماكن (Excel)"
        subtitle="صدّر أسعار التوصيل الحالية أو استورد قائمة مناطق كاملة من ملف إكسيل."
        accentColor={theme.accentColor}
        existingCount={deliveryZones.length}
        exportFilename="مناطق-التوصيل-مطبعة-كريم.xlsx"
        exportSheetName="المناطق والأسعار"
        exportColumns={[
          { header: 'اسم المنطقة', width: 28 },
          { header: 'سعر التوصيل', width: 16 },
          { header: 'ملاحظات', width: 32 },
        ]}
        getExportRows={() =>
          deliveryZones.map((z) => [z.name, z.price, z.notes || ''])
        }
        templateFilename="نموذج-مناطق-التوصيل.xlsx"
        templateColumns={[
          { header: 'اسم المنطقة', width: 28 },
          { header: 'سعر التوصيل', width: 16 },
          { header: 'ملاحظات', width: 32 },
        ]}
        templateSampleRows={[
          ['مدينة نصر', 50, 'توصيل في نفس اليوم'],
          ['التجمع الخامس', 80, 'خلال 24 ساعة'],
        ]}
        parseRows={parseZoneRows}
        buildPreview={(parsed, mode) => {
          const plan = planZoneImport(parsed, deliveryZones, mode);
          return {
            totalValid: parsed.length,
            toCreateCount: plan.toCreate.length,
            toUpdateCount: plan.toUpdate.length,
            skippedCount: plan.skippedCount,
            previewColumns: ['اسم المنطقة', 'سعر التوصيل', 'ملاحظات'],
            previewRows: parsed.map((r) => [r.name, r.price, r.notes]),
          };
        }}
        onConfirmImport={(parsed, mode) => importDeliveryZones(parsed, mode)}
      />
    </div>
  );
};
