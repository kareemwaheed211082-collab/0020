import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  CheckCheck,
  Clock,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AlertType } from '../types';

const TYPE_STYLES: Record<AlertType, { bg: string; label: string; icon: React.ReactNode }> = {
  income: {
    bg: 'bg-emerald-600',
    label: 'دخول نقدية',
    icon: <ArrowDownLeft className="h-5 w-5" />,
  },
  expense: {
    bg: 'bg-rose-600',
    label: 'خروج نقدية',
    icon: <ArrowUpRight className="h-5 w-5" />,
  },
  advance: {
    bg: 'bg-amber-600',
    label: 'سلفة موظف',
    icon: <Wallet className="h-5 w-5" />,
  },
  attendance: {
    bg: 'bg-[#4F68D8]',
    label: 'حضور وانصراف',
    icon: <Clock className="h-5 w-5" />,
  },
};

export const AlertBanner: React.FC = () => {
  const { activeBanner, dismissBanner, markAlertSeen } = useApp();
  if (!activeBanner) return null;

  const meta = TYPE_STYLES[activeBanner.alertType] || TYPE_STYLES.income;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="no-print fixed inset-x-0 top-3 z-[60] flex justify-center px-3 pointer-events-none"
    >
      <div
        className={`kp-alert-banner pointer-events-auto flex w-full max-w-xl flex-col gap-2.5 rounded-2xl ${meta.bg} px-4 py-3 text-white shadow-xl sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
            {meta.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <p className="truncate text-sm font-bold">{activeBanner.title}</p>
            </div>
            <p className="text-xs leading-snug text-white/95 line-clamp-2">{activeBanner.message}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => void markAlertSeen(activeBanner.id, true)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-slate-900 shadow-sm transition hover:bg-white/90"
          >
            <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>شوفتها</span>
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="تأجيل الإشعار وإبقاؤه غير مقروء"
            title="لاحقاً (تبقى غير مقروءة)"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-white/25"
          >
            <span>لاحقاً</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
