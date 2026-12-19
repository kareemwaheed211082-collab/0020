import React, { useState } from 'react';
import { ArrowUpRight, Lock, Wallet, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { verifyAttendancePassword } from '../utils/calculations';

const EXPENSE_CATEGORIES = [
  'خامات وأحبار',
  'ورق وتابلوهات',
  'إيجار ومرافق',
  'صيانة ماكينات',
  'نقل ومواصلات',
  'نثريات ومصروف يومي',
];

export const QuickExpenseModal: React.FC = () => {
  const { showQuickExpense, setShowQuickExpense, addTransaction, todayStr } = useApp();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(todayStr);
  const [error, setError] = useState('');

  if (!showQuickExpense) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }
    await addTransaction({
      type: 'expense',
      category,
      amount: num,
      description: description.trim() || category,
      dateStr: dateStr || todayStr,
    });
    setAmount('');
    setDescription('');
    setError('');
    setShowQuickExpense(false);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <ArrowUpRight className="h-5 w-5" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              تسجيل خارج من الخزنة
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowQuickExpense(false)}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="exp-amount" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              المبلغ (ج.م)
            </label>
            <input
              id="exp-amount"
              type="number"
              step="0.01"
              min="0.01"
              autoFocus
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="مثال: 250"
              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="exp-cat" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              البند
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-date" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              التاريخ
            </label>
            <input
              id="exp-date"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="exp-desc" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              ملاحظات / سبب الصرف
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: شراء حبر أصلي لماكينة الألوان"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700"
            >
              تسجيل الصرف
            </button>
            <button
              type="button"
              onClick={() => setShowQuickExpense(false)}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const QuickAdvanceModal: React.FC = () => {
  const { showQuickAdvance, setShowQuickAdvance, employees, addAdvance, todayStr } = useApp();
  const [employeeId, setEmployeeId] = useState(employees[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [dateStr, setDateStr] = useState(todayStr);
  const [error, setError] = useState('');

  if (!showQuickAdvance) return null;

  const activeEmpId = employeeId || employees[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmpId) {
      setError('يرجى إضافة موظف أولاً من قسم العاملين.');
      return;
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('يرجى إدخال مبلغ سلفة صحيح.');
      return;
    }
    await addAdvance({
      employeeId: activeEmpId,
      amount: num,
      reason: reason.trim() || 'سلفة على الراتب',
      dateStr: dateStr || todayStr,
    });
    setAmount('');
    setReason('');
    setError('');
    setShowQuickAdvance(false);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <Wallet className="h-5 w-5" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              صرف سلفة موظف
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowQuickAdvance(false)}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="adv-emp" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              الموظف
            </label>
            <select
              id="adv-emp"
              value={activeEmpId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {employees.length === 0 ? (
                <option value="">لا يوجد موظفون</option>
              ) : (
                employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.role}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="adv-amount" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              مبلغ السلفة (يُخصم تلقائياً من الراتب)
            </label>
            <input
              id="adv-amount"
              type="number"
              step="0.01"
              min="0.01"
              autoFocus
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="مثال: 500"
              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="adv-date" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              التاريخ
            </label>
            <input
              id="adv-date"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="adv-reason" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              السبب / ملاحظات
            </label>
            <input
              id="adv-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="مثال: ظرف طارئ"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            تُسجل السلفة تلقائياً في خارج الخزنة اليوم وتُخصم من صافي الراتب المستحق يوم 5.
          </p>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white transition hover:bg-amber-700"
            >
              تأكيد صرف السلفة
            </button>
            <button
              type="button"
              onClick={() => setShowQuickAdvance(false)}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface PasswordGateModalProps {
  open: boolean;
  title: string;
  description: string;
  onVerified: () => void;
  onClose: () => void;
}

/**
 * Verifies the owner's attendance password via SHA-256 hash.
 * The password itself is never displayed, hinted, or exposed anywhere in the UI.
 */
export const PasswordGateModal: React.FC<PasswordGateModalProps> = ({
  open,
  title,
  description,
  onVerified,
  onClose,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setError('');
    const ok = await verifyAttendancePassword(pin);
    setChecking(false);
    if (ok) {
      setPin('');
      onVerified();
    } else {
      setError('كلمة المرور غير صحيحة.');
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#637EE7]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
              onClose();
            }}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{description}</p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label htmlFor="att-pass-input" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              كلمة المرور
            </label>
            <input
              id="att-pass-input"
              type="password"
              autoFocus
              autoComplete="off"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
              className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center text-base tracking-widest text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {error && <p className="text-center text-xs font-bold text-rose-600">{error}</p>}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={checking || !pin.trim()}
              className="flex-1 rounded-xl bg-[#637EE7] py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {checking ? 'جاري التحقق...' : 'تحقق'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
                onClose();
              }}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
