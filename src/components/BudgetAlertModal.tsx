import { AlertOctagon, AlertTriangle, X } from 'lucide-react';
import { BudgetAlertEvent, CurrencyCode } from '../types/expense';
import { formatCurrency, formatReadableDate } from '../lib/format';

interface BudgetAlertModalProps {
  alert: BudgetAlertEvent | null;
  currency: CurrencyCode;
  onDismiss: () => void;
  onReviewLimits: () => void;
}

export function BudgetAlertModal({
  alert,
  currency,
  onDismiss,
  onReviewLimits,
}: BudgetAlertModalProps) {
  if (!alert) return null;

  const isExceeded = alert.status === 'exceeded';
  const percent = Math.round(alert.ratio * 100);
  const diff = Math.abs(alert.spent - alert.limit);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onDismiss}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="budget-alert-heading"
    >
      <div
        className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isExceeded ? 'bg-red-50 text-[#B91C1C]' : 'bg-amber-50 text-[#B45309]'
            }`}
          >
            {isExceeded ? <AlertOctagon className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss alert"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 id="budget-alert-heading" className="text-lg font-semibold text-[#0F172A] mb-1.5">
          {isExceeded ? 'Daily spending limit exceeded' : 'Approaching your daily limit'}
        </h3>
        <p className="text-sm text-[#475569] leading-relaxed mb-5">
          {isExceeded
            ? `Adding "${alert.triggerTitle}" pushed your spending on ${formatReadableDate(alert.date)} over budget by ${formatCurrency(diff, currency)}.`
            : `Adding "${alert.triggerTitle}" brought your spending on ${formatReadableDate(alert.date)} to ${percent}% of your daily limit, leaving ${formatCurrency(diff, currency)}.`}
        </p>

        <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg p-3.5 mb-6">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[#64748B]">Daily total</span>
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              {formatCurrency(alert.spent, currency)} / {formatCurrency(alert.limit, currency)} ({percent}%)
            </span>
          </div>
          <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${isExceeded ? 'bg-[#B91C1C]' : 'bg-[#B45309]'}`}
              style={{ width: `${Math.min(100, percent)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#0F172A]/45"
              style={{ left: '80%' }}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onReviewLimits();
            }}
            className="px-4 py-2 text-xs font-medium text-[#334155] border border-[#E5E7EB] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Adjust daily limit
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className={`px-5 py-2 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer ${
              isExceeded ? 'bg-[#B91C1C] hover:bg-red-800' : 'bg-[#0F172A] hover:bg-slate-800'
            }`}
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
}
