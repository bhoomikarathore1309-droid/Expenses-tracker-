import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CurrencyCode,
  DailyLimitRecord,
  ExpenseRecord,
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
  shiftDateKey,
} from '../lib/format';
import { BudgetStatusBanner } from './BudgetStatusBanner';

interface OverviewViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  expenses: ExpenseRecord[];
  defaultDailyLimit: number;
  customLimitsMap: Map<string, DailyLimitRecord>;
  currency: CurrencyCode;
  loading: boolean;
  onOpenAdd: (dateKey: string) => void;
  onEditExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expense: ExpenseRecord) => Promise<void>;
  onSaveDailyLimit: (dateKey: string, limitAmount: number, note: string) => Promise<void>;
  onResetDailyLimit: (dateKey: string) => Promise<void>;
  onLoadSamples: () => Promise<void>;
  onGoToLimits: () => void;
  onGoToExpenses: () => void;
}

export function OverviewView({
  selectedDate,
  onSelectDate,
  expenses,
  defaultDailyLimit,
  customLimitsMap,
  currency,
  loading,
  onOpenAdd,
  onEditExpense,
  onDeleteExpense,
  onSaveDailyLimit,
  onResetDailyLimit,
  onLoadSamples,
  onGoToLimits,
  onGoToExpenses,
}: OverviewViewProps) {
  const [editingLimitInline, setEditingLimitInline] = useState(false);
  const [limitInput, setLimitInput] = useState('');
  const [limitNoteInput, setLimitNoteInput] = useState('');
  const [limitSaving, setLimitSaving] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayKey = getTodayKey();
  const limitMeta = useMemo(
    () => getEffectiveLimit(selectedDate, defaultDailyLimit, customLimitsMap),
    [selectedDate, defaultDailyLimit, customLimitsMap]
  );

  const dayExpenses = useMemo(
    () => expenses.filter((e) => e.date === selectedDate),
    [expenses, selectedDate]
  );

  const spentToday = useMemo(
    () => Number(dayExpenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2)),
    [dayExpenses]
  );

  const evaluation = useMemo(
    () => evaluateBudgetStatus(spentToday, limitMeta.amount),
    [spentToday, limitMeta.amount]
  );

  const dayWantTotal = useMemo(
    () => Number(dayExpenses.filter((e) => e.type === 'want').reduce((sum, e) => sum + e.amount, 0).toFixed(2)),
    [dayExpenses]
  );

  const last7Stats = useMemo(() => {
    const keys = getRecentDateKeys(7, selectedDate);
    let withinCount = 0;
    let activeDays = 0;
    const chartData = keys.map((key) => {
      const total = Number(
        expenses
          .filter((e) => e.date === key)
          .reduce((s, e) => s + e.amount, 0)
          .toFixed(2)
      );
      const dayLimit = getEffectiveLimit(key, defaultDailyLimit, customLimitsMap).amount;
      const status = evaluateBudgetStatus(total, dayLimit).status;
      if (total > 0) activeDays += 1;
      if (total <= dayLimit) withinCount += 1;
      return {
        dateKey: key,
        label: formatReadableDate(key, 'day'),
        spent: total,
        limit: dayLimit,
        status,
        pct: Math.round((total / dayLimit) * 100),
      };
    });
    return { chartData, withinCount, activeDays };
  }, [selectedDate, expenses, defaultDailyLimit, customLimitsMap]);

  const openInlineLimit = () => {
    setLimitInput(String(limitMeta.amount));
    setLimitNoteInput(limitMeta.note ?? '');
    setLimitError(null);
    setEditingLimitInline(true);
  };

  const handleSaveInlineLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(limitInput);
    if (!Number.isFinite(num) || num <= 0 || num > VALIDATION_LIMITS.MAX_AMOUNT) {
      setLimitError(`Enter a limit between 0.01 and ${VALIDATION_LIMITS.MAX_AMOUNT.toLocaleString()}.`);
      return;
    }
    setLimitSaving(true);
    setLimitError(null);
    try {
      await onSaveDailyLimit(selectedDate, num, limitNoteInput);
      setEditingLimitInline(false);
    } catch (err) {
      setLimitError(err instanceof Error ? err.message : 'Could not update limit.');
    } finally {
      setLimitSaving(false);
    }
  };

  const handleResetLimit = async () => {
    setLimitSaving(true);
    setLimitError(null);
    try {
      await onResetDailyLimit(selectedDate);
      setEditingLimitInline(false);
    } catch (err) {
      setLimitError(err instanceof Error ? err.message : 'Could not reset limit.');
    } finally {
      setLimitSaving(false);
    }
  };

  const handleDelete = async (expense: ExpenseRecord) => {
    setDeletingId(expense.id);
    try {
      await onDeleteExpense(expense);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onLoadSamples();
    } finally {
      setSeeding(false);
    }
  };

  const barWidth = Math.min(100, Math.max(0, evaluation.ratio * 100));

  return (
    <div className="space-y-6">
      {/* Date Navigation Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[#0F172A]">
            {formatReadableDate(selectedDate)}
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {limitMeta.isCustom
              ? `Custom daily limit active${limitMeta.note ? ` · ${limitMeta.note}` : ''}`
              : 'Using your default daily spending limit'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center bg-white border border-[#E5E7EB] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => onSelectDate(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
              className="w-8 h-8 flex items-center justify-center rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className={`px-3 h-8 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                selectedDate === todayKey
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(shiftDateKey(selectedDate, 1))}
              aria-label="Next day"
              className="w-8 h-8 flex items-center justify-center rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <label className="relative flex items-center bg-white border border-[#E5E7EB] rounded-lg px-2.5 h-9 cursor-pointer hover:border-[#CBD5E1] transition-colors">
            <Calendar className="w-3.5 h-3.5 text-[#64748B] mr-1.5 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              aria-label="Choose date"
              className="text-xs font-mono tabular-nums text-[#0F172A] bg-transparent focus:outline-none cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Warning (80%+) or Exceeded Alert Banner */}
      {!loading && (
        <BudgetStatusBanner
          dateKey={selectedDate}
          spent={spentToday}
          limit={limitMeta.amount}
          status={evaluation.status}
          percent={evaluation.percent}
          remaining={evaluation.remaining}
          overBy={evaluation.overBy}
          currency={currency}
          onAdjustLimit={openInlineLimit}
        />
      )}

      {/* Focal Anchor: Daily Spending Limit Panel */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5 text-xs font-medium mb-2">
              {evaluation.status === 'exceeded' ? (
                <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
                  <AlertOctagon className="w-3.5 h-3.5" />
                  Limit exceeded
                </span>
              ) : evaluation.status === 'warning' ? (
                <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Warning · Approaching limit
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Within daily limit
                </span>
              )}
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="text-[#64748B]">
                {limitMeta.isCustom ? 'Custom limit' : 'Default limit'}
              </span>
            </div>

            {loading ? (
              <div className="h-10 w-56 bg-slate-100 rounded animate-pulse" />
            ) : (
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="font-mono tabular-nums text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A]">
                  {formatCurrency(spentToday, currency)}
                </span>
                <span className="text-sm text-[#64748B] font-mono tabular-nums">
                  spent of {formatCurrency(limitMeta.amount, currency)} limit
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openInlineLimit}
              className="px-3.5 py-2 text-xs font-medium text-[#334155] bg-white border border-[#E5E7EB] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Set day limit
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd(selectedDate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add expense
            </button>
          </div>
        </div>

        {/* Inline limit editor */}
        {editingLimitInline && (
          <form
            onSubmit={handleSaveInlineLimit}
            className="mb-6 p-4 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="w-full sm:w-44">
              <label htmlFor="inline-limit-amount" className="block text-xs font-medium text-[#334155] mb-1">
                Limit for this day ({getCurrencySymbol(currency)})
              </label>
              <input
                id="inline-limit-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={VALIDATION_LIMITS.MAX_AMOUNT}
                required
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                autoFocus
                className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
            <div className="flex-1 min-w-0">
              <label htmlFor="inline-limit-note" className="block text-xs font-medium text-[#334155] mb-1">
                Reason (optional)
              </label>
              <input
                id="inline-limit-note"
                type="text"
                maxLength={VALIDATION_LIMITS.LIMIT_NOTE_MAX}
                placeholder="e.g., Grocery run, tight weekday budget"
                value={limitNoteInput}
                onChange={(e) => setLimitNoteInput(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={limitSaving}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {limitSaving ? 'Saving...' : 'Save'}
              </button>
              {limitMeta.isCustom && (
                <button
                  type="button"
                  onClick={handleResetLimit}
                  disabled={limitSaving}
                  title="Revert to default limit"
                  className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium text-[#475569] border border-[#E5E7EB] bg-white rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Default
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingLimitInline(false)}
                className="h-9 px-3 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {limitError && <p className="text-xs text-[#B91C1C] sm:col-span-full">{limitError}</p>}
          </form>
        )}

        {/* Daily Progress Bar with explicit 80% warning tick */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs text-[#64748B] mb-2 font-mono tabular-nums">
            <span>0%</span>
            <span className="text-[#B45309] font-medium">
              80% warning ({formatCurrency(limitMeta.amount * 0.8, currency)})
            </span>
            <span>{evaluation.percent}% used</span>
          </div>
          <div className="relative h-3 bg-[#F1F5F9] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-200 ${
                evaluation.status === 'exceeded'
                  ? 'bg-[#B91C1C]'
                  : evaluation.status === 'warning'
                    ? 'bg-[#B45309]'
                    : 'bg-[#15803D]'
              }`}
              style={{ width: `${barWidth}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#0F172A]/55"
              style={{ left: '80%' }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Clean 3-column summary row separated by hairline dividers */}
        <div className="pt-5 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 sm:divide-x sm:divide-[#E5E7EB]">
          <div className="sm:pr-6">
            <p className="text-xs text-[#64748B] mb-1">
              {evaluation.status === 'exceeded' ? 'Over daily limit' : 'Remaining today'}
            </p>
            <p
              className={`font-mono tabular-nums text-lg font-semibold ${
                evaluation.status === 'exceeded'
                  ? 'text-[#B91C1C]'
                  : evaluation.status === 'warning'
                    ? 'text-[#B45309]'
                    : 'text-[#0F172A]'
              }`}
            >
              {evaluation.status === 'exceeded'
                ? `+${formatCurrency(evaluation.overBy, currency)}`
                : formatCurrency(evaluation.remaining, currency)}
            </p>
          </div>
          <div className="sm:px-6">
            <p className="text-xs text-[#64748B] mb-1">Discretionary (wants)</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
              {formatCurrency(dayWantTotal, currency)}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
              {spentToday > 0 ? `${Math.round((dayWantTotal / spentToday) * 100)}% of today's spend` : 'No spending logged'}
            </p>
          </div>
          <div className="sm:pl-6">
            <p className="text-xs text-[#64748B] mb-1">Days within limit (last 7)</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
              {last7Stats.withinCount} / 7
            </p>
            <button
              type="button"
              onClick={onGoToLimits}
              className="text-[11px] font-medium text-[#0F766E] hover:underline mt-0.5 cursor-pointer"
            >
              Manage daily limits
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-column split: Today's ledger + 7-day chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Purchases for {formatReadableDate(selectedDate, 'short')}</h2>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {dayExpenses.length} {dayExpenses.length === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            {expenses.length > 0 && (
              <button
                type="button"
                onClick={onGoToExpenses}
                className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer whitespace-nowrap"
              >
                View all
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : dayExpenses.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#0F172A] mb-1">No expenses logged for this day</p>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto mb-5">
                Start adding daily purchases to track them against your {formatCurrency(limitMeta.amount, currency)} limit.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenAdd(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log first expense
                </button>
                {expenses.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeed}
                    disabled={seeding}
                    className="px-4 py-2 text-xs font-medium text-[#334155] border border-[#E5E7EB] rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {seeding ? 'Loading...' : 'Load sample entries'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {dayExpenses.map((item) => (
                <li
                  key={item.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{item.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1.5 truncate">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={item.type === 'want' ? 'text-[#B45309]' : 'text-[#475569]'}>
                        {item.type === 'want' ? 'Discretionary' : 'Essential'}
                      </span>
                      {item.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.note}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
                      {formatCurrency(item.amount, currency)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEditExpense(item)}
                        aria-label={`Edit ${item.title}`}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={deletingId === item.id}
                        aria-label={`Delete ${item.title}`}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Compact 7-day chart */}
        <section className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">7-day spending pace</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Bars reflect each day's spending status
              </p>
            </div>
          </div>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7Stats.chartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { limit?: number; pct?: number } }) => {
                    const num = Number(value ?? 0);
                    const lim = props?.payload?.limit ?? limitMeta.amount;
                    return [`${formatCurrency(num, currency)} / ${formatCurrency(lim, currency)}`, 'Spent'];
                  }}
                />
                <ReferenceLine
                  y={defaultDailyLimit}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="spent"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                  onClick={(data) => {
                    const key = (data?.payload as { dateKey?: string } | undefined)?.dateKey;
                    if (key) onSelectDate(key);
                  }}
                  className="cursor-pointer"
                >
                  {last7Stats.chartData.map((entry) => (
                    <Cell
                      key={entry.dateKey}
                      fill={
                        entry.status === 'exceeded'
                          ? '#B91C1C'
                          : entry.status === 'warning'
                            ? '#B45309'
                            : '#15803D'
                      }
                      opacity={entry.dateKey === selectedDate ? 1 : 0.72}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D]" />
              Under 80%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#B45309]" />
              80%–100% warning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#B91C1C]" />
              Over limit
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
