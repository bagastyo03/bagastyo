import React from 'react';
import { WORK_STATUS, normalizeWorkStatus } from '../utils/permissions';
import { Check, Clock, Eye, XCircle } from 'lucide-react';

export default function ModerationStepper({ status }) {
  const s = normalizeWorkStatus(status);

  if (s === WORK_STATUS.DRAFT) {
    return (
      <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400">
        <Clock className="w-3.5 h-3.5" />
        <span>Tersimpan sebagai Draf — belum diajukan ke antrean Editor.</span>
      </div>
    );
  }

  const isPending = s === WORK_STATUS.PENDING;
  const isInReview = s === WORK_STATUS.IN_REVIEW;
  const isAccepted = s === WORK_STATUS.ACCEPTED;
  const isDeclined = s === WORK_STATUS.DECLINED;

  const steps = [
    {
      label: 'Pending',
      sub: 'Pengguna',
      state: isPending ? 'active' : 'done',
      icon: Clock,
    },
    {
      label: 'In Review',
      sub: 'Editor',
      state: isInReview ? 'active' : isAccepted || isDeclined ? 'done' : 'idle',
      icon: Eye,
    },
    {
      label: isDeclined ? 'Declined' : 'Accepted / Posted',
      sub: 'Admin',
      state: isAccepted ? 'done-ok' : isDeclined ? 'done-bad' : 'idle',
      icon: isDeclined ? XCircle : Check,
    },
  ];

  const getCircleClass = (state) => {
    if (state === 'done-ok') return 'bg-emerald-600 text-white border-emerald-600';
    if (state === 'done-bad') return 'bg-rose-600 text-white border-rose-600';
    if (state === 'done') return 'bg-emerald-500 text-white border-emerald-500';
    if (state === 'active') return 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-200 dark:ring-amber-900/50';
    return 'bg-stone-100 dark:bg-[#151515] text-stone-400 border-stone-200 dark:border-stone-700';
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
      {steps.map((step, idx) => {
        const Icon = step.icon;
        return (
          <React.Fragment key={step.label}>
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${getCircleClass(
                  step.state
                )}`}
              >
                <Icon className="w-3 h-3" />
              </span>
              <div className="leading-tight">
                <p
                  className={`text-[11px] font-bold ${
                    step.state === 'idle'
                      ? 'text-stone-400 dark:text-stone-500'
                      : step.state === 'done-bad'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[9px] uppercase tracking-wider text-stone-400">{step.sub}</p>
              </div>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`h-0.5 w-6 sm:w-10 rounded-full ${
                  step.state === 'done' || step.state === 'done-ok'
                    ? 'bg-emerald-400'
                    : 'bg-stone-200 dark:bg-stone-700'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
