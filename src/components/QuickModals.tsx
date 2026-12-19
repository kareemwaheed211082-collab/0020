import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Lock, LogIn, LogOut, Sun, UserCheck, Wallet, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getCurrentTimeHHMM,
  isFriday,
  verifyAttendancePassword,
} from '../utils/calculations';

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

export const QuickCheckOutModal: React.FC = () => {
  const {
    showQuickCheckOut,
    setShowQuickCheckOut,
    employees,
    attendance,
    todayStr,
    recordCheckIn,
    recordCheckOut,
  } = useApp();

  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState(() => getCurrentTimeHHMM());
  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (showQuickCheckOut) {
      setSelectedTime(getCurrentTimeHHMM());
      setFeedback('');
      setSelectedEmpId((prev) => {
        if (prev && employees.some((e) => e.id === prev)) return prev;
        return employees[0]?.id || '';
      });
    }
  }, [showQuickCheckOut, employees]);

  if (!showQuickCheckOut) return null;

  const isTodayFri = isFriday(todayStr);

  const handleUseCurrentTime = () => {
    setSelectedTime(getCurrentTimeHHMM());
  };

  const handleClose = () => {
    setFeedback('');
    setShowQuickCheckOut(false);
  };

  const handleQuickOut = async (attendanceId: string, empId: string, empName: string) => {
    const time = selectedTime || getCurrentTimeHHMM();
    setBusyEmpId(empId);
    try {
      await recordCheckOut(attendanceId, time);
      setFeedback(`تم تسجيل انصراف ${empName} الساعة ${time}`);
    } finally {
      setBusyEmpId(null);
    }
  };

  const handleQuickIn = async (empId: string, empName: string) => {
    const time = selectedTime || getCurrentTimeHHMM();
    setBusyEmpId(empId);
    try {
      const ok = await recordCheckIn(empId, time, todayStr);
      if (ok) {
        setFeedback(`تم تسجيل حضور ${empName} الساعة ${time}`);
      }
    } finally {
      setBusyEmpId(null);
    }
  };

  const getEmployeeTodayAtt = (empId: string) =>
    attendance.find((a) => a.employeeId === empId && a.dateStr === todayStr);

  const activeEmp = employees.find((e) => e.id === selectedEmpId) || employees[0];
  const activeEmpAtt = activeEmp ? getEmployeeTodayAtt(activeEmp.id) : undefined;
  const canCheckIn = Boolean(activeEmp) && !isTodayFri && !activeEmpAtt;
  const canCheckOut = Boolean(
    activeEmp && !isTodayFri && activeEmpAtt && activeEmpAtt.status !== 'absent' && !activeEmpAtt.checkOut
  );

  const pendingCheckOuts = employees.filter((emp) => {
    const rec = getEmployeeTodayAtt(emp.id);
    return rec && rec.status !== 'absent' && !rec.checkOut;
  }).length;
  const notCheckedInCount = employees.filter((emp) => !getEmployeeTodayAtt(emp.id)).length;

  const getStatusLabel = (empId: string) => {
    const rec = getEmployeeTodayAtt(empId);
    if (!rec) return 'لم يسجل حضور اليوم';
    if (rec.status === 'absent') return 'غائب اليوم';
    if (!rec.checkOut) return `حضر ${rec.checkIn} — في انتظار الانصراف`;
    return `حضر ${rec.checkIn} · انصرف ${rec.checkOut}`;
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-attendance-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
            <UserCheck className="h-5 w-5" />
            <div>
              <h2
                id="quick-attendance-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                تسجيل حضور وانصراف
              </h2>
              <p className="kp-tabular text-[11px] text-slate-500 dark:text-slate-400">
                بتاريخ {todayStr} · لم يحضروا: {notCheckedInCount} · في انتظار الانصراف: {pendingCheckOuts}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق نافذة الحضور والانصراف"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {isTodayFri ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <Sun className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>اليوم الجمعة إجازة رسمية — تسجيل الحضور والانصراف مغلق تلقائياً.</span>
            </div>
          ) : employees.length > 0 ? (
            <div className="space-y-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <div>
                <label
                  htmlFor="quick-att-emp"
                  className="mb-1 block text-xs font-extrabold text-slate-800 dark:text-slate-100"
                >
                  اختر اسم العامل
                </label>
                <select
                  id="quick-att-emp"
                  value={activeEmp?.id || ''}
                  onChange={(e) => {
                    setSelectedEmpId(e.target.value);
                    setFeedback('');
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {getStatusLabel(emp.id)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[140px] flex-1">
                  <label
                    htmlFor="quick-checkout-time"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    وقت الحضور / الانصراف
                  </label>
                  <input
                    id="quick-checkout-time"
                    type="time"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleUseCurrentTime}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  الوقت الحالي الآن
                </button>
              </div>

              {activeEmp && (
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {activeEmp.name}
                    </span>
                    <span className="kp-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      ميعاد الوردية: {activeEmp.shiftStart} - {activeEmp.shiftEnd}
                    </span>
                  </div>
                  <div className="kp-tabular mt-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    الحالة اليوم: {getStatusLabel(activeEmp.id)}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  disabled={!canCheckIn || busyEmpId === activeEmp?.id}
                  onClick={() => activeEmp && void handleQuickIn(activeEmp.id, activeEmp.name)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-extrabold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <LogIn className="h-4 w-4" />
                  <span>تسجيل حضور</span>
                </button>

                <button
                  type="button"
                  disabled={!canCheckOut || busyEmpId === activeEmp?.id}
                  onClick={() =>
                    activeEmp &&
                    activeEmpAtt &&
                    void handleQuickOut(activeEmpAtt.id, activeEmp.id, activeEmp.name)
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-extrabold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <LogOut className="h-4 w-4" />
                  <span>تسجيل انصراف</span>
                </button>
              </div>
            </div>
          ) : null}

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {employees.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              لا يوجد موظفون مسجلون حالياً — أضف موظفاً من قسم العاملين.
            </p>
          ) : (
            <div>
              <div className="mb-2 text-xs font-extrabold text-slate-600 dark:text-slate-300">
                حالة جميع العاملين اليوم
              </div>
              <div className="space-y-2">
                {employees.map((emp) => {
                  const todayAtt = getEmployeeTodayAtt(emp.id);
                  const isBusy = busyEmpId === emp.id;
                  const isSelected = activeEmp?.id === emp.id;

                  return (
                    <div
                      key={emp.id}
                      onClick={() => setSelectedEmpId(emp.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-600 dark:bg-indigo-950/30'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {emp.name}
                        </div>
                        <div className="kp-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.role} · الوردية {emp.shiftStart} - {emp.shiftEnd}
                        </div>
                      </div>

                      {isTodayFri ? (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          إجازة رسمية
                        </span>
                      ) : !todayAtt ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEmpId(emp.id);
                            void handleQuickIn(emp.id, emp.name);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          <span>حضور</span>
                        </button>
                      ) : todayAtt.status === 'absent' ? (
                        <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                          غائب اليوم
                        </span>
                      ) : !todayAtt.checkOut ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEmpId(emp.id);
                            void handleQuickOut(todayAtt.id, emp.id, emp.name);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>انصراف (حضر {todayAtt.checkIn})</span>
                        </button>
                      ) : (
                        <span className="kp-tabular inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>حضر {todayAtt.checkIn} · انصرف {todayAtt.checkOut}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            إغلاق
          </button>
        </div>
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
