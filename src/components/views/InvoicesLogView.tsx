import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FilePlus2,
  Link2,
  ReceiptText,
  Search,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  findUnlinkedPaidInvoices,
  formatCurrency,
  getInvoiceLinkedPaidTotal,
} from '../../utils/calculations';

type RangeFilter = 'today' | 'month' | 'all';
type StatusFilter = 'all' | 'paid' | 'remaining';

export const InvoicesLogView: React.FC = () => {
  const {
    invoices,
    transactions,
    todayStr,
    monthKey,
    theme,
    openNewInvoice,
    openInvoiceInEditor,
    collectInvoiceRemaining,
    linkInvoiceToAccounts,
    duplicateRecordCount,
    cleanupDuplicateInvoices,
    deleteInvoice,
  } = useApp();

  const [range, setRange] = useState<RangeFilter>('month');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);
  const busyRef = useRef(false);

  const prefix = range === 'today' ? todayStr : range === 'month' ? monthKey : undefined;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (prefix && !inv.dateStr.startsWith(prefix)) return false;
      if (statusFilter === 'paid' && inv.remaining > 0) return false;
      if (statusFilter === 'remaining' && inv.remaining <= 0) return false;
      if (q) {
        const hay = [
          inv.invoiceNumber,
          inv.customerName,
          inv.customerPhone,
          inv.deliveryZoneName || '',
          inv.courierName || '',
          inv.sellerName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, prefix, statusFilter, search]);

  const kpis = useMemo(() => {
    let totalValue = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    for (const inv of filtered) {
      totalValue += Number(inv.total) || 0;
      totalPaid += Number(inv.paid) || 0;
      totalRemaining += Number(inv.remaining) || 0;
    }
    return {
      count: filtered.length,
      totalValue: Math.round(totalValue * 100) / 100,
      totalPaid: Math.round(totalPaid * 100) / 100,
      totalRemaining: Math.round(totalRemaining * 100) / 100,
    };
  }, [filtered]);

  const unlinkedCount = useMemo(
    () => findUnlinkedPaidInvoices(invoices, transactions).length,
    [invoices, transactions]
  );

  const handleCollect = async (invoiceId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(invoiceId);
    try {
      await collectInvoiceRemaining(invoiceId);
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleLink = async (invoiceId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(invoiceId);
    try {
      await linkInvoiceToAccounts(invoiceId);
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleDelete = async (invoiceId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(invoiceId);
    try {
      await deleteInvoice(invoiceId);
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleCleanupDuplicates = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setCleaningDuplicates(true);
    try {
      await cleanupDuplicateInvoices();
    } finally {
      busyRef.current = false;
      setCleaningDuplicates(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            سجل الفواتير
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            جميع الفواتير المحفوظة مرتبطة تلقائياً بدخل المطبعة وحسابات العملاء والمناديب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
            {(
              [
                ['today', 'اليوم'],
                ['month', 'هذا الشهر'],
                ['all', 'الكل'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRange(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  range === k
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openNewInvoice}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: theme.accentColor }}
          >
            <FilePlus2 className="h-4 w-4" />
            <span>فاتورة جديدة</span>
          </button>
        </div>
      </div>

      {/* Legacy duplicate cleanup notice if older duplicate docs exist in cloud */}
      {duplicateRecordCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              تم اكتشاف وإخفاء {duplicateRecordCount} سجل مكرر قديم من السحابة تلقائياً — كل فاتورة معروضة مرة واحدة فقط.
            </span>
          </div>
          <button
            type="button"
            disabled={cleaningDuplicates}
            onClick={() => void handleCleanupDuplicates()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{cleaningDuplicates ? 'جاري التنظيف...' : 'حذف المكررات نهائياً'}</span>
          </button>
        </div>
      )}

      {/* Sync status note if any paid invoice was unlinked */}
      {unlinkedCount > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <Link2 className="h-4 w-4 shrink-0" />
          <span>
            توجد {unlinkedCount} فاتورة غير مربوطة بالكامل بحسابات المطبعة — اضغط «ربط بالحسابات» بجانبها لإضافتها فوراً إلى الداخل.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>عدد الفواتير</span>
            <ReceiptText className="h-4 w-4 kp-icon-color" />
          </div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold">{kpis.count}</div>
        </div>

        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">إجمالي قيمة الفواتير</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatCurrency(kpis.totalValue)}
          </div>
        </div>

        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">المحصّل (في الحسابات)</div>
          <div className="kp-tabular mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(kpis.totalPaid)}
          </div>
        </div>

        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500">المتبقي (مديونيات)</div>
          <div
            className={`kp-tabular mt-1 text-2xl font-extrabold ${
              kpis.totalRemaining > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(kpis.totalRemaining)}
          </div>
        </div>
      </div>

      {/* Filters + Invoices Table */}
      <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث برقم الفاتورة أو اسم العميل أو الهاتف أو المندوب..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['all', 'الكل'],
                ['paid', 'مدفوعة'],
                ['remaining', 'عليها متبقي'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  statusFilter === k
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            لا توجد فواتير مطابقة للفترة أو البحث المختار.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 px-3">رقم الفاتورة</th>
                  <th className="py-2.5 px-3">العميل</th>
                  <th className="py-2.5 px-3">التوصيل / المندوب</th>
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3 text-left">الإجمالي</th>
                  <th className="py-2.5 px-3 text-left">المدفوع</th>
                  <th className="py-2.5 px-3 text-left">المتبقي</th>
                  <th className="py-2.5 px-3 text-center">ربط الحسابات</th>
                  <th className="py-2.5 px-3 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((inv) => {
                  const linkedTotal = getInvoiceLinkedPaidTotal(inv, transactions);
                  const isMissingLink = inv.paid > 0 && inv.paid - linkedTotal > 0.01;
                  const isBusy = busyId === inv.id;

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="kp-tabular py-3 px-3 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold">{inv.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.customerType === 'wholesale' ? 'جملة' : 'قطاعي'}
                          {inv.customerPhone ? (
                            <span className="kp-tabular mr-1.5" dir="ltr">
                              · {inv.customerPhone}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {inv.hasDelivery ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                              <Truck className="h-3.5 w-3.5 kp-icon-color shrink-0" />
                              <span>{inv.deliveryZoneName || 'توصيل'}</span>
                            </div>
                            {inv.courierName && (
                              <div className="text-[11px] text-slate-500">{inv.courierName}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">استلام بالمطبعة</span>
                        )}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {inv.dateStr}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-left font-extrabold whitespace-nowrap">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-left font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(inv.paid)}
                      </td>
                      <td
                        className={`kp-tabular py-3 px-3 text-left font-bold whitespace-nowrap ${
                          inv.remaining > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {inv.remaining > 0 ? formatCurrency(inv.remaining) : '—'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {inv.paid <= 0 ? (
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            آجلة (لم يُدفع)
                          </span>
                        ) : isMissingLink ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleLink(inv.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700 disabled:opacity-50"
                          >
                            <Link2 className="h-3 w-3" />
                            <span>ربط بالحسابات</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>مربوطة</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openInvoiceInEditor(inv.id)}
                            title="عرض وطباعة الفاتورة"
                            aria-label={`عرض فاتورة ${inv.invoiceNumber}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>عرض</span>
                          </button>

                          {inv.remaining > 0 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCollect(inv.id)}
                              title="تحصيل المتبقي وإضافته للدخل"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Wallet className="h-3 w-3" />
                              <span>تحصيل</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(inv.id)}
                            title="حذف الفاتورة"
                            aria-label={`حذف فاتورة ${inv.invoiceNumber}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
