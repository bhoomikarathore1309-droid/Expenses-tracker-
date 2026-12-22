import { useEffect, useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  CATEGORIES,
  CurrencyCode,
  DailyLimitRecord,
  ExpenseCategory,
  ExpenseInput,
  ExpenseRecord,
  ExpenseType,
  PAYMENT_METHODS,
  PaymentMethod,
  VALIDATION_LIMITS,
} from '../types/expense';
import {
  evaluateBudgetStatus,
  formatCurrency,
  getCurrencySymbol,
  getEffectiveLimit,
  getTodayKey,
} from '../lib/format';

interface ExpenseModalProps {
  open: boolean;
  defaultDate: string;
  editingExpense: ExpenseRecord | null;
  expenses: ExpenseRecord[];
  defaultDailyLimit: number;
  customLimitsMap: Map<string, DailyLimitRecord>;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: ExpenseInput, existingId?: string) => Promise<void>;
}

export function ExpenseModal({
  open,
  defaultDate,
  editingExpense,
  expenses,
  defaultDailyLimit,
  customLimitsMap,
  currency,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [type, setType] = useState<ExpenseType>('want');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [date, setDate] = useState(defaultDate || getTodayKey());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr(String(editingExpense.amount));
      setCategory(editingExpense.category);
      setType(editingExpense.type);
      setPaymentMethod(editingExpense.paymentMethod);
      setDate(editingExpense.date);
      setNote(editingExpense.note ?? '');
    } else {
      setTitle('');
      setAmountStr('');
      setCategory('Food');
      setType('want');
      setPaymentMethod('card');
      setDate(defaultDate || getTodayKey());
      setNote('');
    }
  }, [open, editingExpense, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const parsedAmount = Number(amountStr);
  const validEnteredAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  // Real-time impact forecast against selected date's daily spending limit
  const forecast = useMemo(() => {
    const existingForDate = expenses
      .filter((e) => e.date === date && e.id !== editingExpense?.id)
      .reduce((sum, e) => sum + e.amount, 0);
    const limitMeta = getEffectiveLimit(date, defaultDailyLimit, customLimitsMap);
    const projectedSpent = Number((existingForDate + validEnteredAmount).toFixed(2));
    const evaluation = evaluateBudgetStatus(projectedSpent, limitMeta.amount);
    return {
      existingForDate,
      projectedSpent,
      limit: limitMeta.amount,
      isCustomLimit: limitMeta.isCustom,
      ...evaluation,
    };
  }, [expenses, date, editingExpense, defaultDailyLimit, customLimitsMap, validEnteredAmount]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Enter what you bought.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > VALIDATION_LIMITS.MAX_AMOUNT) {
      setError(`Enter a valid amount between 0.01 and ${VALIDATION_LIMITS.MAX_AMOUNT.toLocaleString()}.`);
      return;
    }
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(date)) {
      setError('Select a valid calendar date.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          title: trimmedTitle,
          amount: parsedAmount,
          category,
          type,
          paymentMethod,
          date,
          note: note.trim(),
        },
        editingExpense?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const progressWidth = Math.min(100, Math.max(0, forecast.ratio * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E5E7EB] rounded-xl shadow-lg overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 id="expense-modal-title" className="text-base font-semibold text-[#0F172A]">
              {editingExpense ? 'Edit expense' : 'Add expense'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Preview how this purchase affects your daily limit before saving
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Live daily limit impact preview */}
          <div
            className={`rounded-lg border p-3.5 transition-colors ${
              forecast.status === 'exceeded'
                ? 'bg-red-50/75 border-red-200'
                : forecast.status === 'warning'
                  ? 'bg-amber-50/75 border-amber-200'
                  : 'bg-[#F8FAFC] border-[#E5E7EB]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-2">
              <span className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
                {forecast.status === 'exceeded' ? (
                  <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C]" />
                ) : forecast.status === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                )}
                <span>
                  {forecast.status === 'exceeded'
                    ? `Exceeds daily limit by ${formatCurrency(forecast.overBy, currency)}`
                    : forecast.status === 'warning'
                      ? `Warning: reaches ${forecast.percent}% of daily limit`
                      : `Within daily limit (${forecast.percent}%)`}
                </span>
              </span>
              <span className="font-mono tabular-nums text-[#475569] shrink-0">
                {formatCurrency(forecast.projectedSpent, currency)} / {formatCurrency(forecast.limit, currency)}
              </span>
            </div>
            <div className="relative h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-150 ${
                  forecast.status === 'exceeded'
                    ? 'bg-[#B91C1C]'
                    : forecast.status === 'warning'
                      ? 'bg-[#B45309]'
                      : 'bg-[#15803D]'
                }`}
                style={{ width: `${progressWidth}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-[2px] bg-[#0F172A]/45"
                style={{ left: '80%' }}
                title="80% warning threshold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <label htmlFor="exp-title" className="block text-xs font-medium text-[#334155] mb-1.5">
                Item or merchant
              </label>
              <input
                id="exp-title"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.TITLE_MAX}
                placeholder="e.g., Coffee, Groceries, Bus fare"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                className="w-full h-10 px-3 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="exp-amount" className="block text-xs font-medium text-[#334155] mb-1.5">
                Amount ({getCurrencySymbol(currency)})
              </label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={VALIDATION_LIMITS.MAX_AMOUNT}
                required
                placeholder="0.00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="exp-category" className="block text-xs font-medium text-[#334155] mb-1.5">
                Category
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full h-10 px-3 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-date" className="block text-xs font-medium text-[#334155] mb-1.5">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-medium text-[#334155] mb-1.5">Purchase type</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                <button
                  type="button"
                  onClick={() => setType('need')}
                  className={`h-8 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    type === 'need' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Essential (Need)
                </button>
                <button
                  type="button"
                  onClick={() => setType('want')}
                  className={`h-8 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    type === 'want' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Discretionary (Want)
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="exp-payment" className="block text-xs font-medium text-[#334155] mb-1.5">
                Payment method
              </label>
              <select
                id="exp-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full h-10 px-3 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="exp-note" className="block text-xs font-medium text-[#334155] mb-1.5">
              Note (optional)
            </label>
            <textarea
              id="exp-note"
              rows={2}
              maxLength={VALIDATION_LIMITS.EXPENSE_NOTE_MAX}
              placeholder="Was this planned or an impulse buy?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg transition-colors disabled:opacity-60 cursor-pointer ${
                forecast.status === 'exceeded'
                  ? 'bg-[#B91C1C] hover:bg-red-800'
                  : 'bg-[#0F172A] hover:bg-slate-800'
              }`}
            >
              {submitting
                ? 'Saving...'
                : editingExpense
                  ? 'Save changes'
                  : forecast.status === 'exceeded'
                    ? 'Add over limit'
                    : 'Add expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
