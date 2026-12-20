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
import type { AccountsKpiId, AccountsSectionId } from '../../utils/designSettings';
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
    appLayout,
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

  const renderKpiCard = (kpiId: AccountsKpiId) => {
    switch (kpiId) {
      case 'income':
        return (
          <div
            key="income"
            className="kp-app-surface kp-app-surface-border border p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold opacity-65">إجمالي الداخل</span>
              <TrendingUp className="h-5 w-5" style={{ color: appLayout.successColor }} />
            </div>
            <div
              className="kp-tabular mt-2 text-2xl font-extrabold"
              style={{ color: appLayout.successColor }}
            >
              {formatCurrency(stats.income)}
            </div>
            <p className="mt-1 text-[11px] opacity-65">
              إجمالي الفواتير ({invoiceStats.count}):{' '}
              <strong className="kp-tabular">{formatCurrency(invoiceStats.totalSales)}</strong>
              {invoiceStats.totalRemaining > 0 && (
                <>
                  {' · '}آجل:{' '}
                  <strong className="kp-tabular" style={{ color: appLayout.warningColor }}>
                    {formatCurrency(invoiceStats.totalRemaining)}
                  </strong>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setActiveSection('invoices')}
              className="mt-1.5 text-[11px] font-bold hover:underline"
              style={{ color: theme.accentColor }}
            >
              فتح سجل الفواتير ←
            </button>
          </div>
        );

      case 'expense':
        return (
          <div
            key="expense"
            className="kp-app-surface kp-app-surface-border border p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold opacity-65">إجمالي الخارج والمصروفات</span>
              <TrendingDown className="h-5 w-5" style={{ color: appLayout.dangerColor }} />
            </div>
            <div
              className="kp-tabular mt-2 text-2xl font-extrabold"
              style={{ color: appLayout.dangerColor }}
            >
              {formatCurrency(stats.expense)}
            </div>
            <p className="mt-1 text-[11px] opacity-65">الخامات والمصروفات وسلف الموظفين</p>
          </div>
        );

      case 'net':
        return (
          <div
            key="net"
            className="kp-app-surface kp-app-surface-border border p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold opacity-65">صافي الربح بعد المصروفات</span>
              <Wallet className="h-5 w-5 kp-icon-color" />
            </div>
            <div
              className="kp-tabular mt-2 text-2xl font-extrabold"
              style={stats.net < 0 ? { color: appLayout.dangerColor } : undefined}
            >
              {formatCurrency(stats.net)}
            </div>
            <p className="mt-1 text-[11px] opacity-65">إجمالي {stats.count} حركة مالية</p>
          </div>
        );
    }
  };

  const renderSection = (sectionId: AccountsSectionId) => {
    switch (sectionId) {
      case 'kpis':
        return (
          <div
            key="kpis"
            className={`grid grid-cols-1 gap-4 ${
              appLayout.accountsKpiCols === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
            }`}
          >
            {appLayout.accountsKpiOrder.map((kpiId) => renderKpiCard(kpiId))}
          </div>
        );

      case 'addForm':
        if (!showAdd) return null;
        return (
          <form
            key="addForm"
            onSubmit={(e) => void handleAdd(e)}
            className="kp-app-surface kp-app-surface-border border p-4"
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
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold opacity-80 dark:border-slate-700"
              >
                إلغاء
              </button>
            </div>
          </form>
        );

      case 'ledger':
        return (
          <div
            key="ledger"
            className="kp-app-surface kp-app-surface-border border p-4"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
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
              <p className="py-10 text-center text-sm opacity-50">
                لا توجد حركات مالية مطابقة للفترة المختارة.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-right text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs opacity-65 dark:border-slate-800">
                      <th className="px-3 py-2.5">النوع</th>
                      <th className="px-3 py-2.5">البند</th>
                      <th className="px-3 py-2.5">الوصف</th>
                      <th className="px-3 py-2.5">التاريخ</th>
                      <th className="px-3 py-2.5 text-left">المبلغ</th>
                      <th className="px-3 py-2.5 text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filtered.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="whitespace-nowrap px-3 py-3">
                          <span
                            className="inline-flex items-center gap-1 text-xs font-bold"
                            style={{
                              color:
                                tx.type === 'income'
                                  ? appLayout.successColor
                                  : appLayout.dangerColor,
                            }}
                          >
                            {tx.type === 'income' ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                            {tx.type === 'income' ? 'داخل' : 'خارج'}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold">{tx.category}</td>
                        <td className="px-3 py-3 text-xs opacity-75">{tx.description}</td>
                        <td className="kp-tabular px-3 py-3 text-xs opacity-65">{tx.dateStr}</td>
                        <td
                          className="kp-tabular px-3 py-3 text-left font-bold"
                          style={{
                            color:
                              tx.type === 'income'
                                ? appLayout.successColor
                                : appLayout.dangerColor,
                          }}
                        >
                          {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => void deleteTransaction(tx.id)}
                            aria-label={`حذف حركة ${tx.category}`}
                            className="rounded-lg p-1.5 opacity-50 transition hover:bg-rose-50 hover:text-rose-600 hover:opacity-100 dark:hover:bg-rose-950/60"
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
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">حسابات المطبعة</h2>
          <p className="text-xs opacity-65">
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

      {appLayout.accountsSectionOrder.map((secId) => renderSection(secId))}
    </div>
  );
};
