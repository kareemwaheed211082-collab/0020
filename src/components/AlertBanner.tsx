import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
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
  const { activeBanner, dismissBanner } = useApp();
  if (!activeBanner) return null;

  const meta = TYPE_STYLES[activeBanner.alertType] || TYPE_STYLES.income;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="no-print fixed inset-x-0 top-3 z-[60] flex justify-center px-3 pointer-events-none"
    >
      <div
        className={`kp-alert-banner pointer-events-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-2xl ${meta.bg} px-4 py-3 text-white shadow-xl`}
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
            <p className="truncate text-xs text-white/95">{activeBanner.message}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="إغلاق التنبيه"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
