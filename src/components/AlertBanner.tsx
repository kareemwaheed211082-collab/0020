import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellOff,
  BellRing,
  CheckCheck,
  Clock,
  Volume2,
  Wallet,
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
  const {
    activeBanner,
    dismissBanner,
    markAlertSeen,
    isAlarmRinging,
    ringingAlertIds,
    stopAlarm,
  } = useApp();

  if (!activeBanner && !isAlarmRinging) return null;

  const meta = activeBanner ? TYPE_STYLES[activeBanner.alertType] || TYPE_STYLES.income : TYPE_STYLES.attendance;
  const title = activeBanner?.title || 'تنبيه مستمر نشط';
  const message =
    activeBanner?.message || 'يوجد إشعار غير مقروء يرن الآن — اضغط لإيقاف الصوت والاهتزاز.';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="no-print fixed inset-x-0 top-3 z-[60] flex justify-center px-3 pointer-events-none"
    >
      <div
        className={`kp-alert-banner pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl ${
          isAlarmRinging ? 'bg-rose-600 ring-4 ring-rose-300/70 dark:ring-rose-500/40' : meta.bg
        } px-4 py-3 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            {isAlarmRinging ? <Volume2 className="h-5 w-5 animate-pulse" /> : meta.icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <BellRing className={`h-3.5 w-3.5 shrink-0 ${isAlarmRinging ? 'animate-bounce' : ''}`} />
              <p className="truncate text-sm font-extrabold">{title}</p>
              {isAlarmRinging && (
                <span className="rounded-lg bg-white/25 px-2 py-0.5 text-[10px] font-extrabold">
                  رنين مستمر ({ringingAlertIds.length})
                </span>
              )}
            </div>
            <p className="text-xs leading-snug text-white/95 line-clamp-2">{message}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => {
              if (activeBanner) {
                void markAlertSeen(activeBanner.id, true);
              }
              stopAlarm();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-slate-900 shadow-sm transition hover:bg-white/90"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            <span>{isAlarmRinging ? 'إيقاف الصوت (شوفتها)' : 'شوفتها'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopAlarm();
              dismissBanner();
            }}
            aria-label="كتم الصوت وإبقاء الإشعار غير مقروء"
            title="كتم فقط (تبقى غير مقروءة)"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/20 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/30"
          >
            <BellOff className="h-3.5 w-3.5" />
            <span>لاحقاً</span>
          </button>
        </div>
      </div>
    </div>
  );
};
