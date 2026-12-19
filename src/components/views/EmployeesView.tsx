import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Lock,
  LogIn,
  LogOut as LogOutIcon,
  Pencil,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AttendanceRecord, Employee } from '../../types';
import {
  calculateEmployeePayroll,
  calculateEmployeeRates,
  calculateShiftHours,
  formatCurrency,
  getCurrentTimeHHMM,
  getNextPaydayInfo,
} from '../../utils/calculations';
import { PasswordGateModal } from '../QuickModals';

type StaffTab = 'payroll' | 'attendance' | 'advances';

export const EmployeesView: React.FC = () => {
  const {
    employees,
    attendance,
    advances,
    todayStr,
    monthKey,
    now,
    theme,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    recordCheckIn,
    recordCheckOut,
    updateAttendanceRecord,
    deleteAttendanceRecord,
    deleteAdvance,
    setShowQuickAdvance,
  } = useApp();

  const [tab, setTab] = useState<StaffTab>('payroll');

  // Employee form
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [eName, setEName] = useState('');
  const [eRole, setERole] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eSalary, setESalary] = useState('5000');
  const [eStart, setEStart] = useState('09:00');
  const [eEnd, setEEnd] = useState('18:00');

  // Password gate for editing/deleting attendance records
  const [pendingAction, setPendingAction] = useState<
    | { type: 'edit'; record: AttendanceRecord }
    | { type: 'delete'; record: AttendanceRecord }
    | null
  >(null);

  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [attIn, setAttIn] = useState('');
  const [attOut, setAttOut] = useState('');
  const [attStatus, setAttStatus] = useState<'present' | 'late' | 'absent'>('present');
  const [attNotes, setAttNotes] = useState('');

  const payday = useMemo(() => getNextPaydayInfo(now), [now]);

  const previewHours = useMemo(() => calculateShiftHours(eStart, eEnd), [eStart, eEnd]);
  const previewRates = useMemo(
    () => calculateEmployeeRates(Number(eSalary) || 0, previewHours),
    [eSalary, previewHours]
  );

  const resetEmpForm = () => {
    setEditingEmpId(null);
    setEName('');
    setERole('');
    setEPhone('');
    setESalary('5000');
    setEStart('09:00');
    setEEnd('18:00');
    setShowEmpForm(false);
  };

  const openEditEmp = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setEName(emp.name);
    setERole(emp.role);
    setEPhone(emp.phone);
    setESalary(String(emp.monthlySalary));
    setEStart(emp.shiftStart);
    setEEnd(emp.shiftEnd);
    setShowEmpForm(true);
  };

  const handleSaveEmp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eName.trim()) return;
    const hours = calculateShiftHours(eStart, eEnd);
    const payload = {
      name: eName.trim(),
      role: eRole.trim() || 'موظف',
      phone: ePhone.trim(),
      monthlySalary: Math.max(0, Number(eSalary) || 0),
      shiftStart: eStart,
      shiftEnd: eEnd,
      workHoursPerDay: hours,
    };
    if (editingEmpId) {
      await updateEmployee(editingEmpId, payload);
    } else {
      await addEmployee(payload);
    }
    resetEmpForm();
  };

  const handlePasswordVerified = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'delete') {
      void deleteAttendanceRecord(pendingAction.record.id);
    } else {
      const rec = pendingAction.record;
      setEditingAtt(rec);
      setAttIn(rec.checkIn);
      setAttOut(rec.checkOut);
      setAttStatus(rec.status);
      setAttNotes(rec.notes || '');
    }
    setPendingAction(null);
  };

  const handleSaveAttEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAtt) return;
    await updateAttendanceRecord(editingAtt.id, {
      checkIn: attIn,
      checkOut: attOut,
      status: attStatus,
      notes: attNotes,
    });
    setEditingAtt(null);
  };

  return (
    <div className="space-y-5">
      {/* Header + Payday 5th Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            العاملين والرواتب والحضور
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            حساب اليوم والساعة تلقائي · التأخير ساعتين يخصم نصف يوم · تعديل الحضور محمي بكلمة مرور.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>
              {payday.isPaydayToday
                ? 'اليوم موعد استحقاق الرواتب (يوم 5)'
                : `استحقاق الرواتب: ${payday.formattedDate} (متبقي ${payday.daysRemaining} يوم)`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowQuickAdvance(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
          >
            <Wallet className="h-4 w-4" />
            <span>صرف سلفة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetEmpForm();
              setShowEmpForm(true);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: theme.accentColor }}
          >
            <UserPlus className="h-4 w-4" />
            <span>إضافة موظف</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex w-fit items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
        {(
          [
            ['payroll', 'الموظفون والرواتب'],
            ['attendance', 'سجل الحضور والانصراف'],
            ['advances', `السلف (${advances.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Add/Edit Employee Form */}
      {showEmpForm && (
        <form
          onSubmit={(e) => void handleSaveEmp(e)}
          className="kp-app-surface rounded-2xl border border-slate-200 p-5 shadow-sm dark:border-slate-800"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold">
              {editingEmpId ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
            </h3>
            <button
              type="button"
              onClick={resetEmpForm}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="emp-name" className="mb-1 block text-xs font-bold">اسم الموظف</label>
              <input
                id="emp-name"
                type="text"
                required
                value={eName}
                onChange={(e) => setEName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="emp-role" className="mb-1 block text-xs font-bold">الوظيفة</label>
              <input
                id="emp-role"
                type="text"
                value={eRole}
                onChange={(e) => setERole(e.target.value)}
                placeholder="مصمم / فني طباعة / مساعد"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="emp-phone" className="mb-1 block text-xs font-bold">رقم الهاتف</label>
              <input
                id="emp-phone"
                type="tel"
                dir="ltr"
                value={ePhone}
                onChange={(e) => setEPhone(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="emp-salary" className="mb-1 block text-xs font-bold">الراتب الشهري (ج.م)</label>
              <input
                id="emp-salary"
                type="number"
                min="0"
                required
                value={eSalary}
                onChange={(e) => setESalary(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="emp-start" className="mb-1 block text-xs font-bold">موعد الحضور</label>
              <input
                id="emp-start"
                type="time"
                value={eStart}
                onChange={(e) => setEStart(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="emp-end" className="mb-1 block text-xs font-bold">موعد الانصراف</label>
              <input
                id="emp-end"
                type="time"
                value={eEnd}
                onChange={(e) => setEEnd(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Live Automatic Calculation Preview */}
          <div className="mt-3 flex flex-wrap items-center gap-6 rounded-xl bg-slate-100 px-4 py-2.5 text-xs dark:bg-slate-800">
            <div>
              ساعات العمل اليومية:{' '}
              <strong className="kp-tabular">{previewHours} ساعة</strong>
            </div>
            <div>
              سعر اليوم تلقائياً:{' '}
              <strong className="kp-tabular text-emerald-700 dark:text-emerald-400">
                {formatCurrency(previewRates.dailyRate)}
              </strong>
            </div>
            <div>
              سعر الساعة تلقائياً:{' '}
              <strong className="kp-tabular text-[#4F68D8] dark:text-indigo-300">
                {formatCurrency(previewRates.hourlyRate)}
              </strong>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              {editingEmpId ? 'حفظ التعديلات' : 'حفظ الموظف'}
            </button>
            <button
              type="button"
              onClick={resetEmpForm}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: Payroll & Quick Check-In / Check-Out */}
      {tab === 'payroll' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {employees.length === 0 ? (
            <div className="kp-app-surface col-span-full rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400 dark:border-slate-800">
              لا يوجد موظفون مسجلون حالياً.
            </div>
          ) : (
            employees.map((emp) => {
              const summary = calculateEmployeePayroll(emp, attendance, advances, monthKey);
              const todayAtt = attendance.find(
                (a) => a.employeeId === emp.id && a.dateStr === todayStr
              );

              return (
                <div
                  key={emp.id}
                  className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {emp.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {emp.role} · الموعد: <span className="kp-tabular">{emp.shiftStart} - {emp.shiftEnd}</span> ({emp.workHoursPerDay} س)
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditEmp(emp)}
                        aria-label={`تعديل ${emp.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteEmployee(emp.id)}
                        aria-label={`حذف ${emp.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Auto-calculated Rates & Deductions */}
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                      <div className="text-[11px] text-slate-500">الراتب الشهري</div>
                      <div className="kp-tabular mt-0.5 font-extrabold">
                        {formatCurrency(emp.monthlySalary)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                      <div className="text-[11px] text-slate-500">سعر اليوم</div>
                      <div className="kp-tabular mt-0.5 font-bold">
                        {formatCurrency(summary.dailyRate)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                      <div className="text-[11px] text-slate-500">سعر الساعة</div>
                      <div className="kp-tabular mt-0.5 font-bold">
                        {formatCurrency(summary.hourlyRate)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div className="flex justify-between">
                      <span className="text-slate-500">خصم التأخير ({summary.penaltyHalfDays} نصف يوم)</span>
                      <span className="kp-tabular font-bold text-rose-600">
                        - {formatCurrency(summary.penaltyAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">إجمالي السلف هذا الشهر</span>
                      <span className="kp-tabular font-bold text-amber-600">
                        - {formatCurrency(summary.advancesTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold dark:border-slate-800">
                      <span>الصافي المستحق يوم 5</span>
                      <span className="kp-tabular text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(summary.netSalary)}
                      </span>
                    </div>
                  </div>

                  {/* Quick Today Check-in / Check-out */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {!todayAtt ? (
                      <button
                        type="button"
                        onClick={() => void recordCheckIn(emp.id, getCurrentTimeHHMM(), todayStr)}
                        className="inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>تسجيل حضور الآن</span>
                      </button>
                    ) : !todayAtt.checkOut ? (
                      <button
                        type="button"
                        onClick={() => void recordCheckOut(todayAtt.id, getCurrentTimeHHMM())}
                        className="inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:opacity-90 dark:bg-slate-100 dark:text-slate-900"
                      >
                        <LogOutIcon className="h-4 w-4" />
                        <span>تسجيل انصراف (حضر {todayAtt.checkIn})</span>
                      </button>
                    ) : (
                      <div className="flex flex-1 items-center justify-center rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        حضر {todayAtt.checkIn} · انصرف {todayAtt.checkOut}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Protected Attendance Log */}
      {tab === 'attendance' && (
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Lock className="h-4 w-4 kp-icon-color" />
              <span>سجل الحضور والانصراف (التعديل أو الحذف محمي بكلمة مرور المالك)</span>
            </div>
          </div>

          {attendance.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              لا توجد سجلات حضور بعد.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 px-3">الموظف</th>
                    <th className="py-2.5 px-3">التاريخ</th>
                    <th className="py-2.5 px-3 text-center">حضور</th>
                    <th className="py-2.5 px-3 text-center">انصراف</th>
                    <th className="py-2.5 px-3 text-center">تأخير</th>
                    <th className="py-2.5 px-3 text-center">الجزاء</th>
                    <th className="py-2.5 px-3 text-center">إجراءات (محمي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {attendance.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-bold">{rec.employeeName}</td>
                      <td className="kp-tabular py-3 px-3 text-xs text-slate-500">{rec.dateStr}</td>
                      <td className="kp-tabular py-3 px-3 text-center font-semibold">
                        {rec.checkIn || '—'}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-center font-semibold">
                        {rec.checkOut || '—'}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-center text-xs font-bold">
                        {rec.lateMinutes > 0 ? `${rec.lateMinutes} دقيقة` : 'منضبط'}
                      </td>
                      <td className="py-3 px-3 text-center text-xs font-bold">
                        {rec.halfDayPenalty ? (
                          <span className="text-rose-600 dark:text-rose-400">خصم نصف يوم</span>
                        ) : rec.status === 'absent' ? (
                          <span className="text-rose-700">غياب</span>
                        ) : (
                          <span className="text-emerald-600">لا يوجد</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'edit', record: rec })}
                            aria-label={`تعديل حضور ${rec.employeeName}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Lock className="h-3 w-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'delete', record: rec })}
                            aria-label={`حذف حضور ${rec.employeeName}`}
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

      {/* TAB 3: Advances Log */}
      {tab === 'advances' && (
        <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          {advances.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              لا توجد سلف مسجلة.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 px-3">الموظف</th>
                    <th className="py-2.5 px-3">التاريخ</th>
                    <th className="py-2.5 px-3">السبب</th>
                    <th className="py-2.5 px-3 text-left">المبلغ (يُخصم تلقائياً)</th>
                    <th className="py-2.5 px-3 text-center">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {advances.map((adv) => (
                    <tr key={adv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-bold">{adv.employeeName}</td>
                      <td className="kp-tabular py-3 px-3 text-xs text-slate-500">{adv.dateStr}</td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                        {adv.reason || '—'}
                      </td>
                      <td className="kp-tabular py-3 px-3 text-left font-bold text-amber-700 dark:text-amber-400">
                        {formatCurrency(adv.amount)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => void deleteAdvance(adv.id)}
                          aria-label={`حذف سلفة ${adv.employeeName}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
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
      )}

      {/* Password Gate Modal (SHA-256 verified, zero hint/exposure) */}
      <PasswordGateModal
        open={!!pendingAction}
        title="تأكيد كلمة مرور المالك"
        description={
          pendingAction?.type === 'delete'
            ? 'لا يمكن حذف سجل الحضور والانصراف إلا بعد إدخال كلمة المرور المعتمدة.'
            : 'لا يمكن تعديل سجل الحضور والانصراف إلا بعد إدخال كلمة المرور المعتمدة.'
        }
        onVerified={handlePasswordVerified}
        onClose={() => setPendingAction(null)}
      />

      {/* Unlocked Attendance Edit Modal */}
      {editingAtt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold">تعديل سجل {editingAtt.employeeName}</h3>
              <button
                type="button"
                onClick={() => setEditingAtt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveAttEdit(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">الحالة</label>
                <select
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value as 'present' | 'late' | 'absent')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="present">حاضر</option>
                  <option value="late">متأخر</option>
                  <option value="absent">غائب</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">وقت الحضور</label>
                  <input
                    type="time"
                    value={attIn}
                    onChange={(e) => setAttIn(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">وقت الانصراف</label>
                  <input
                    type="time"
                    value={attOut}
                    onChange={(e) => setAttOut(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">ملاحظات</label>
                <input
                  type="text"
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#637EE7] py-2.5 text-sm font-bold text-white hover:opacity-90"
              >
                حفظ التعديل
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
