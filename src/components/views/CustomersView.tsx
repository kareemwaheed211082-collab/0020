import React, { useMemo, useState } from 'react';
import { Banknote, FileSpreadsheet, Pencil, Search, Trash2, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Customer, CustomerType } from '../../types';
import { formatCurrency } from '../../utils/calculations';
import {
  parseCustomerRows,
  planCustomerImport,
  type ParsedCustomerRow,
} from '../../utils/excelParsers';
import { ExcelImportExportModal } from '../modals/ExcelImportExportModal';

export const CustomersView: React.FC = () => {
  const {
    customers,
    theme,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    payCustomerDebt,
    importCustomers,
  } = useApp();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustomerType>('all');
  const [debtOnly, setDebtOnly] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [custType, setCustType] = useState<CustomerType>('retail');
  const [debtInput, setDebtInput] = useState('');
  const [editingCustomerStats, setEditingCustomerStats] = useState<{
    invoiceCount: number;
    totalSpent: number;
  } | null>(null);

  const [payingCustomer, setPayingCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  // Customers arrive pre-sorted alphabetically in Arabic with orderNumber 1, 2, 3...
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (debtOnly && c.debt <= 0) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.phone.includes(q) &&
        !c.address.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [customers, search, typeFilter, debtOnly]);

  const totalDebt = useMemo(
    () => customers.reduce((sum, c) => sum + (Number(c.debt) || 0), 0),
    [customers]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setAddress('');
    setCustType('retail');
    setDebtInput('');
    setEditingCustomerStats(null);
    setShowForm(false);
  };

  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setCustType(c.type);
    setDebtInput(c.debt > 0 ? String(c.debt) : '');
    setEditingCustomerStats({ invoiceCount: c.invoiceCount, totalSpent: c.totalSpent });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingId) {
      await updateCustomer(editingId, {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        type: custType,
        debt: Math.max(0, Number(debtInput) || 0),
      });
    } else {
      await addCustomer({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        type: custType,
        debt: Math.max(0, Number(debtInput) || 0),
      });
    }
    resetForm();
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingCustomer) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    await payCustomerDebt(payingCustomer.id, amt, payNote.trim());
    setPayingCustomer(null);
    setPayAmount('');
    setPayNote('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            العملاء ({customers.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مرقمين ومرتبين أبجدياً تلقائياً · إجمالي المديونيات:{' '}
            <span className="kp-tabular font-bold text-rose-600 dark:text-rose-400">
              {formatCurrency(totalDebt)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExcelModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>استيراد وتصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: theme.accentColor }}
          >
            <UserPlus className="h-4 w-4" />
            <span>إضافة عميل جديد</span>
          </button>
        </div>
      </div>

      {/* Add/Edit Customer Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-form-title"
        >
          <form
            onSubmit={(e) => void handleSave(e)}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3
                id="customer-form-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                {editingId ? 'تعديل بيانات العميل' : 'تسجيل عميل جديد'}
              </h3>
              <button
                type="button"
                onClick={resetForm}
                aria-label="إغلاق"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editingId && editingCustomerStats && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <span>
                  عدد الفواتير: <strong className="kp-tabular">{editingCustomerStats.invoiceCount}</strong>
                </span>
                <span>
                  إجمالي التعاملات:{' '}
                  <strong className="kp-tabular">{formatCurrency(editingCustomerStats.totalSpent)}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="c-name" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  اسم العميل
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم بالكامل"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="c-phone" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  رقم الهاتف
                </label>
                <input
                  id="c-phone"
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-right text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  نوع العميل (بضغطة زر)
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setCustType('retail')}
                    className={`rounded-lg py-2 text-xs font-bold transition ${
                      custType === 'retail'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    قطاعي
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustType('wholesale')}
                    className={`rounded-lg py-2 text-xs font-bold transition ${
                      custType === 'wholesale'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    جملة
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-addr" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  العنوان
                </label>
                <input
                  id="c-addr"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="العنوان / المنطقة"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-debt" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  {editingId ? 'المديونية الحالية (ج.م)' : 'مديونية سابقة (ج.م)'}
                </label>
                <input
                  id="c-debt"
                  type="number"
                  min="0"
                  step="0.01"
                  value={debtInput}
                  placeholder="اتركه فارغاً إذا لا يوجد مديونية"
                  onChange={(e) => setDebtInput(e.target.value)}
                  className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="submit"
                className="flex-1 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white transition hover:opacity-90"
                style={{ backgroundColor: theme.accentColor }}
              >
                {editingId ? 'حفظ التعديلات' : 'حفظ العميل'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filters */}
      <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو الهاتف أو العنوان..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  ['all', 'الكل'],
                  ['retail', 'قطاعي'],
                  ['wholesale', 'جملة'],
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

            <button
              type="button"
              onClick={() => setDebtOnly((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                debtOnly
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              عليهم مديونية فقط
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            لا توجد عملاء مطابقين للبحث.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 px-2 w-12">#</th>
                  <th className="py-2.5 px-3">الاسم (ترتيب أبجدي)</th>
                  <th className="py-2.5 px-3">رقم الهاتف</th>
                  <th className="py-2.5 px-3">العنوان</th>
                  <th className="py-2.5 px-3 text-center">النوع</th>
                  <th className="py-2.5 px-3 text-center">عدد الفواتير</th>
                  <th className="py-2.5 px-3 text-center">المديونية</th>
                  <th className="py-2.5 px-3 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((cust) => (
                  <tr key={cust.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="kp-tabular py-3 px-2 font-bold text-slate-500">
                      {cust.orderNumber}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                      {cust.name}
                    </td>
                    <td className="kp-tabular py-3 px-3 text-xs" dir="ltr">
                      {cust.phone || '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                      {cust.address || '—'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          void updateCustomer(cust.id, {
                            type: cust.type === 'retail' ? 'wholesale' : 'retail',
                          })
                        }
                        title="اضغط للتبديل بين قطاعي وجملة"
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          cust.type === 'wholesale'
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {cust.type === 'wholesale' ? 'جملة' : 'قطاعي'}
                      </button>
                    </td>
                    <td className="kp-tabular py-3 px-3 text-center font-bold">
                      {cust.invoiceCount}
                    </td>
                    <td className="kp-tabular py-3 px-3 text-center font-bold">
                      {cust.debt > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400">
                          {formatCurrency(cust.debt)}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 text-xs">
                          لا يوجد
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {cust.debt > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingCustomer(cust);
                              setPayAmount(String(cust.debt));
                            }}
                            title="سداد مديونية"
                            aria-label={`سداد مديونية ${cust.name}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            <span>سداد</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(cust)}
                          aria-label={`تعديل ${cust.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCustomer(cust.id)}
                          aria-label={`حذف ${cust.name}`}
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

      {/* Debt Payment Modal */}
      {payingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold">سداد مديونية</h3>
              <button
                type="button"
                onClick={() => setPayingCustomer(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              العميل: <strong>{payingCustomer.name}</strong> · المديونية الحالية:{' '}
              <strong className="kp-tabular text-rose-600">
                {formatCurrency(payingCustomer.debt)}
              </strong>
            </p>
            <form onSubmit={(e) => void handlePaySubmit(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">المبلغ المدفوع (ج.م)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payingCustomer.debt}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="kp-tabular w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">ملاحظة</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="دفعة نقدية / تحويل"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                تأكيد السداد وإضافة للخزنة
              </button>
            </form>
          </div>
        </div>
      )}

      <ExcelImportExportModal<ParsedCustomerRow>
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        title="استيراد وتصدير العملاء (Excel)"
        subtitle="صدّر قاعدة بيانات العملاء كاملة أو استورد عملاء جدد (مع حفظ عدد الفواتير عند التحديث)."
        accentColor={theme.accentColor}
        existingCount={customers.length}
        exportFilename="العملاء-مطبعة-كريم.xlsx"
        exportSheetName="العملاء"
        exportColumns={[
          { header: 'الترتيب', width: 10 },
          { header: 'اسم العميل', width: 26 },
          { header: 'رقم الهاتف', width: 18 },
          { header: 'العنوان', width: 28 },
          { header: 'النوع', width: 12 },
          { header: 'عدد الفواتير', width: 14 },
          { header: 'المديونية', width: 14 },
          { header: 'إجمالي التعاملات', width: 18 },
        ]}
        getExportRows={() =>
          customers.map((c) => [
            c.orderNumber,
            c.name,
            c.phone || '',
            c.address || '',
            c.type === 'wholesale' ? 'جملة' : 'قطاعي',
            c.invoiceCount,
            c.debt,
            c.totalSpent,
          ])
        }
        templateFilename="نموذج-العملاء.xlsx"
        templateColumns={[
          { header: 'اسم العميل', width: 26 },
          { header: 'رقم الهاتف', width: 18 },
          { header: 'العنوان', width: 28 },
          { header: 'النوع', width: 14 },
          { header: 'المديونية', width: 14 },
        ]}
        templateSampleRows={[
          ['محمد إبراهيم', '01012345678', 'مدينة نصر', 'قطاعي', 0],
          ['مطبعة النور للدعاية', '01198765432', 'وسط البلد', 'جملة', 350],
        ]}
        parseRows={parseCustomerRows}
        buildPreview={(parsed, mode) => {
          const plan = planCustomerImport(parsed, customers, mode);
          return {
            totalValid: parsed.length,
            toCreateCount: plan.toCreate.length,
            toUpdateCount: plan.toUpdate.length,
            skippedCount: plan.skippedCount,
            previewColumns: ['اسم العميل', 'رقم الهاتف', 'العنوان', 'النوع', 'المديونية'],
            previewRows: parsed.map((r) => [
              r.name,
              r.phone,
              r.address,
              r.type === 'wholesale' ? 'جملة' : 'قطاعي',
              r.debt,
            ]),
          };
        }}
        onConfirmImport={(parsed, mode) => importCustomers(parsed, mode)}
      />
    </div>
  );
};
