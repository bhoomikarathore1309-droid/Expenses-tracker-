import { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  DailyLimitRecord,
  ExpenseRecord,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/expense';
import {
  evaluateBudgetStatus,
  formatCurrency,
  formatReadableDate,
  getCurrencySymbol,
  getEffectiveLimit,
  getRecentDateKeys,
  getTodayKey,
} from '../lib/format';

interface DailyLimitsViewProps {
  profile: UserProfile;
  expenses: ExpenseRecord[];
  customLimitsMap: Map<string, DailyLimitRecord>;
  currency: CurrencyCode;
  onUpdateDefaults: (updates: {
    defaultDailyLimit?: number;
    currency?: CurrencyCode;
    displayName?: string;
  }) => Promise<void>;
  onSaveDailyLimit: (dateKey: string, limitAmount: number, note: string) => Promise<void>;
  onResetDailyLimit: (dateKey: string) => Promise<void>;
}

export function DailyLimitsView({
  profile,
  expenses,
  customLimitsMap,
  currency,
  onUpdateDefaults,
  onSaveDailyLimit,
  onResetDailyLimit,
}: DailyLimitsViewProps) {
  const [defaultLimitStr, setDefaultLimitStr] = useState(String(profile.defaultDailyLimit));
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(profile.currency);
  const [defaultSaving, setDefaultSaving] = useState(false);
  const [defaultFeedback, setDefaultFeedback] = useState<string | null>(null);

  const [overrideDate, setOverrideDate] = useState(getTodayKey());
  const [overrideAmountStr, setOverrideAmountStr] = useState(String(profile.defaultDailyLimit));
  const [overrideNote, setOverrideNote] = useState('');
  const [overrideSaving, setOverrideSaving] = useState(false);
  const [overrideFeedback, setOverrideFeedback] = useState<string | null>(null);

  const recentRows = useMemo(() => {
    const keys = getRecentDateKeys(14).reverse();
    return keys.map((key) => {
      const limitMeta = getEffectiveLimit(key, profile.defaultDailyLimit, customLimitsMap);
      const spent = Number(
        expenses
          .filter((e) => e.date === key)
          .reduce((s, e) => s + e.amount, 0)
          .toFixed(2)
      );
      const evalRes = evaluateBudgetStatus(spent, limitMeta.amount);
      return {
        dateKey: key,
        spent,
        limit: limitMeta.amount,
        isCustom: limitMeta.isCustom,
        note: limitMeta.note,
        ...evalRes,
      };
    });
  }, [expenses, profile.defaultDailyLimit, customLimitsMap]);

  const handleSaveDefault = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(defaultLimitStr);
    if (!Number.isFinite(num) || num <= 0 || num > VALIDATION_LIMITS.MAX_AMOUNT) {
      setDefaultFeedback(`Enter a valid limit between 0.01 and ${VALIDATION_LIMITS.MAX_AMOUNT.toLocaleString()}.`);
      return;
    }
    setDefaultSaving(true);
    setDefaultFeedback(null);
    try {
      await onUpdateDefaults({ defaultDailyLimit: num, currency: selectedCurrency });
      setDefaultFeedback('Default settings saved.');
    } catch (err) {
      setDefaultFeedback(err instanceof Error ? err.message : 'Failed to save defaults.');
    } finally {
      setDefaultSaving(false);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(overrideAmountStr);
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(overrideDate)) {
      setOverrideFeedback('Choose a valid date.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0 || num > VALIDATION_LIMITS.MAX_AMOUNT) {
      setOverrideFeedback(`Enter a valid limit between 0.01 and ${VALIDATION_LIMITS.MAX_AMOUNT.toLocaleString()}.`);
      return;
    }
    setOverrideSaving(true);
    setOverrideFeedback(null);
    try {
      await onSaveDailyLimit(overrideDate, num, overrideNote);
      setOverrideNote('');
      setOverrideFeedback(`Custom limit saved for ${formatReadableDate(overrideDate, 'short')}.`);
    } catch (err) {
      setOverrideFeedback(err instanceof Error ? err.message : 'Failed to save custom limit.');
    } finally {
      setOverrideSaving(false);
    }
  };

  const prefillDateOverride = (dateKey: string, currentAmount: number, currentNote?: string) => {
    setOverrideDate(dateKey);
    setOverrideAmountStr(String(currentAmount));
    setOverrideNote(currentNote ?? '');
    setOverrideFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[#0F172A]">
          Daily spending limits
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Visual warnings trigger at 80% of a day's limit. Alerts fire as soon as spending exceeds 100%.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Default daily budget */}
        <form onSubmit={handleSaveDefault} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Default daily budget</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Applies to every day without a custom override.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="default-limit" className="block text-xs font-medium text-[#334155] mb-1.5">
                Maximum per day ({getCurrencySymbol(selectedCurrency)})
              </label>
              <input
                id="default-limit"
                type="number"
                step="0.01"
                min="0.01"
                max={VALIDATION_LIMITS.MAX_AMOUNT}
                required
                value={defaultLimitStr}
                onChange={(e) => setDefaultLimitStr(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label htmlFor="currency-select" className="block text-xs font-medium text-[#334155] mb-1.5">
                Currency
              </label>
              <select
                id="currency-select"
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#64748B]">
              {defaultFeedback || `80% warning starts at ${formatCurrency(Number(defaultLimitStr || 0) * 0.8, selectedCurrency)}`}
            </span>
            <button
              type="submit"
              disabled={defaultSaving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {defaultSaving ? 'Saving...' : 'Save default'}
            </button>
          </div>
        </form>

        {/* Custom per-day limit */}
        <form onSubmit={handleSaveOverride} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Custom limit for a specific day</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Plan higher limits for shopping days or tighter caps for weekdays.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="override-date" className="block text-xs font-medium text-[#334155] mb-1.5">
                Date
              </label>
              <input
                id="override-date"
                type="date"
                required
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label htmlFor="override-amount" className="block text-xs font-medium text-[#334155] mb-1.5">
                Daily limit ({getCurrencySymbol(currency)})
              </label>
              <input
                id="override-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={VALIDATION_LIMITS.MAX_AMOUNT}
                required
                value={overrideAmountStr}
                onChange={(e) => setOverrideAmountStr(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="override-note" className="block text-xs font-medium text-[#334155] mb-1.5">
              Note (optional)
            </label>
            <input
              id="override-note"
              type="text"
              maxLength={VALIDATION_LIMITS.LIMIT_NOTE_MAX}
              placeholder="e.g., Weekend groceries, utility bills due"
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#64748B] truncate">{overrideFeedback || 'Overrides default for the chosen date'}</span>
            <button
              type="submit"
              disabled={overrideSaving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {overrideSaving ? 'Saving...' : 'Apply limit'}
            </button>
          </div>
        </form>
      </div>

      {/* 14-day schedule status table */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Last 14 days budget schedule</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Compare actual spending against each day's effective spending limit
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-3 px-5 whitespace-nowrap">Date</th>
                <th className="py-3 px-5 whitespace-nowrap">Limit type</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">Daily limit</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">Spent</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">Usage</th>
                <th className="py-3 px-5 whitespace-nowrap">Status</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-sm">
              {recentRows.map((row) => (
                <tr key={row.dateKey} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3 px-5 text-xs font-medium text-[#0F172A] whitespace-nowrap">
                    {formatReadableDate(row.dateKey)}
                  </td>
                  <td className="py-3 px-5 text-xs text-[#64748B] whitespace-nowrap">
                    {row.isCustom ? `Custom${row.note ? ` · ${row.note}` : ''}` : 'Default'}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#0F172A] text-right whitespace-nowrap">
                    {formatCurrency(row.limit, currency)}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-xs font-semibold text-[#0F172A] text-right whitespace-nowrap">
                    {formatCurrency(row.spent, currency)}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#475569] text-right whitespace-nowrap">
                    {row.percent}%
                  </td>
                  <td className="py-3 px-5 text-xs whitespace-nowrap">
                    {row.status === 'exceeded' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#B91C1C]">
                        <AlertOctagon className="w-3.5 h-3.5" />
                        Over by {formatCurrency(row.overBy, currency)}
                      </span>
                    ) : row.status === 'warning' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#B45309]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Warning (80%+)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Within limit
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => prefillDateOverride(row.dateKey, row.limit, row.note)}
                        className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      {row.isCustom && (
                        <button
                          type="button"
                          onClick={() => onResetDailyLimit(row.dateKey)}
                          title="Reset to default"
                          aria-label={`Reset limit for ${row.dateKey}`}
                          className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
