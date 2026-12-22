import { AlertOctagon, AlertTriangle } from 'lucide-react';
import { BudgetStatus, CurrencyCode } from '../types/expense';
import { formatCurrency, formatReadableDate } from '../lib/format';

interface BudgetStatusBannerProps {
  dateKey: string;
  spent: number;
  limit: number;
  status: BudgetStatus;
  percent: number;
  remaining: number;
  overBy: number;
  currency: CurrencyCode;
  onAdjustLimit: () => void;
}

export function BudgetStatusBanner({
  dateKey,
  spent,
  limit,
  status,
  percent,
  remaining,
  overBy,
  currency,
  onAdjustLimit,
}: BudgetStatusBannerProps) {
  if (status === 'safe') return null;

  const isExceeded = status === 'exceeded';
  const dateLabel = formatReadableDate(dateKey);

  return (
    <div
      role={isExceeded ? 'alert' : 'status'}
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl border ${
        isExceeded
          ? 'bg-red-50/90 border-red-200 text-[#991B1B]'
          : 'bg-amber-50/90 border-amber-200 text-[#92400E]'
      }`}
    >
      <div className="flex items-start gap-3">
        {isExceeded ? (
          <AlertOctagon className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" />
        ) : (
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309]" />
        )}
        <div>
          <p className="text-sm font-semibold">
            {isExceeded
              ? `Alert: Daily spending limit exceeded by ${formatCurrency(overBy, currency)}`
              : percent >= 100
                ? `Warning: You have reached 100% of your daily spending limit`
                : `Warning: You have used ${percent}% of your daily spending limit`}
          </p>
          <p className="text-xs mt-0.5 opacity-90 tabular-nums font-mono">
            {dateLabel} · {formatCurrency(spent, currency)} spent of {formatCurrency(limit, currency)}
            {!isExceeded && ` · ${formatCurrency(remaining, currency)} left`}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onAdjustLimit}
        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
          isExceeded
            ? 'bg-white border-red-200 text-[#991B1B] hover:bg-red-100/60'
            : 'bg-white border-amber-200 text-[#92400E] hover:bg-amber-100/60'
        }`}
      >
        Adjust limit
      </button>
    </div>
  );
}
