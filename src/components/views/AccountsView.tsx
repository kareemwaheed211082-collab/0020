import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeCashflowSummary, formatCurrency } from '../../utils/calculations';

type RangeFilter = 'today' | 'month' | 'all';

export const AccountsView: React.FC = () => {
  const {
    transactions,
    invoices,
    todayStr,
    monthKey,
    addTransaction,
    deleteTransaction,
    setActiveSection,
    theme,
  } = useApp();

  const [range, setRange] = useState<RangeFilter>('month');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [newType, setNewType] = useState<'income' | 'expense'>('income');
  const [newCategory, setNewCategory] = useState('إيراد خارجي');
  const [newAmount, setNewAmount] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDate, setNewDate] = useState(todayStr);

  const prefix = range === 'today' ? todayStr : range === 'month' ? monthKey : undefined;
  const stats = useMemo(
    () => computeCashflowSummary(transactions, prefix),
    [transactions, prefix]
  );

  const invoiceStats = useMemo(() => {
    const filteredInvs = prefix
      ? invoices.filter((inv) => inv.dateStr.startsWith(prefix))
      : invoices;
    let totalSales = 0;
    let totalRemaining = 0;
    for (const inv of filteredInvs) {
      totalSales += Number(inv.total) || 0;
      totalRemaining += Number(inv.remaining) || 0;
    }
    return {
      count: filteredInvs.length,
      totalSales: Math.round(totalSales * 100) / 100,
      totalRemaining: Math.round(totalRemaining * 100) / 100,
    };
  }, [invoices, prefix]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (prefix && !t.dateStr.startsWith(prefix)) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (q && !t.category.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [transactions, prefix, typeFilter, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(newAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    await addTransaction({
      type: newType,
      category: newCategory.trim() || (newType === 'income' ? 'دخل' : 'مصروف'),
      amount: num,
      description: newDesc.trim() || newCategory.trim(),
      dateStr: newDate || todayStr,
    });
    setNewAmount('');
    setNewDesc('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            حسابات المطبعة
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            متابعة الداخل والخارج وصافي الربح بعد المصروفات والسلف بدقة.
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
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: theme.accentColor }}
          >
            <Plus className="h-4 w-4" />
            <span>تسجيل حركة</span>
          </button>
        </div>
      </div>

      {/* KPI Strip: الداخل / الخارج / صافي الربح */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              إجمالي الداخل
            </span>
            <TrendingUp className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="kp-tabular mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(stats.income)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            إجمالي الفواتير ({invoiceStats.count}):{' '}
            <strong className="kp-tabular">{formatCurrency(invoiceStats.totalSales)}</strong>
            {invoiceStats.totalRemaining > 0 && (
              <>
                {' · '}آجل:{' '}
                <strong className="kp-tabular text-amber-600 dark:text-amber-400">
                  {formatCurrency(invoiceStats.totalRemaining)}
                </strong>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => setActiveSection('invoices')}
            className="mt-1.5 text-[11px] font-bold text-[#637EE7] hover:underline"
          >
            فتح سجل الفواتير ←
          </button>
        </div>

        <div className="kp-app-surface rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              إجمالي الخارج والمصروفات
            </span>
            <TrendingDown className="h-5 w-5 text-rose-600" />
          </div>
          <div className="kp-tabular mt-2 text-2xl font-extrabold text-rose-700 dark:text-rose-400">
            {formatCurrency(stats.expense)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            الخامات والمصروفات وسلف الموظفين
          </p>
        </div>

        <div className="kp-app-surface rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              صافي الربح بعد المصروفات
            </span>
            <Wallet className="h-5 w-5 kp-icon-color" />
          </div>
          <div
            className={`kp-tabular mt-2 text-2xl font-extrabold ${
              stats.net >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(stats.net)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            إجمالي {stats.count} حركة مالية
          </p>
        </div>
      </div>

      {/* Add Transaction Form */}
      {showAdd && (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
        >
          <h3 className="mb-3 text-sm font-bold">إضافة حركة مالية جديدة</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={newType}
              onChange={(e) => {
                const v = e.target.value as 'income' | 'expense';
                setNewType(v);
                setNewCategory(v === 'income' ? 'إيراد خارجي' : 'مصروفات عامة');
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="income">داخل (إيراد)</option>
              <option value="expense">خارج (مصروف)</option>
            </select>

            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="البند"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="المبلغ (ج.م)"
              className="kp-tabular rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="kp-tabular rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="الوصف / ملاحظة"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl px-5 py-2 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              حفظ الحركة
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Search + Filters + Ledger Table */}
      <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالبند أو الوصف..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['all', 'الكل'],
                ['income', 'داخل'],
                ['expense', 'خارج'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  typeFilter === k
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
          <p className="py-10 text-center text-sm text-slate-400">
            لا توجد حركات مالية مطابقة للفترة المختارة.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 px-3">النوع</th>
                  <th className="py-2.5 px-3">البند</th>
                  <th className="py-2.5 px-3">الوصف</th>
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3 text-left">المبلغ</th>
                  <th className="py-2.5 px-3 text-center">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                        {tx.type === 'income' ? 'داخل' : 'خارج'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold">{tx.category}</td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                      {tx.description}
                    </td>
                    <td className="kp-tabular py-3 px-3 text-xs text-slate-500">{tx.dateStr}</td>
                    <td
                      className={`kp-tabular py-3 px-3 text-left font-bold ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => void deleteTransaction(tx.id)}
                        aria-label={`حذف حركة ${tx.category}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
