import { format, parseISO, subDays, addDays, isValid } from 'date-fns';
import {
  BudgetStatus,
  CURRENCIES,
  CurrencyCode,
  DailyLimitRecord,
  ExpenseRecord,
} from '../types/expense';

export const WARNING_THRESHOLD = 0.8;

export function getTodayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const parsed = parseISO(dateKey);
  const base = isValid(parsed) ? parsed : new Date();
  return format(addDays(base, deltaDays), 'yyyy-MM-dd');
}

export function getRecentDateKeys(count: number, endDateKey: string = getTodayKey()): string[] {
  const parsed = parseISO(endDateKey);
  const end = isValid(parsed) ? parsed : new Date();
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(format(subDays(end, i), 'yyyy-MM-dd'));
  }
  return keys;
}

export function formatReadableDate(dateKey: string, style: 'short' | 'full' | 'day' = 'full'): string {
  const parsed = parseISO(dateKey);
  if (!isValid(parsed)) return dateKey;
  if (style === 'short') return format(parsed, 'MMM d');
  if (style === 'day') return format(parsed, 'EEE d');
  const today = getTodayKey();
  const yesterday = shiftDateKey(today, -1);
  if (dateKey === today) return `Today, ${format(parsed, 'MMM d')}`;
  if (dateKey === yesterday) return `Yesterday, ${format(parsed, 'MMM d')}`;
  return format(parsed, 'EEE, MMM d, yyyy');
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: Math.abs(amount % 1) > 0.001 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  return CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';
}

export function getEffectiveLimit(
  dateKey: string,
  defaultDailyLimit: number,
  customLimitsMap: Map<string, DailyLimitRecord>
): { amount: number; isCustom: boolean; note?: string } {
  const custom = customLimitsMap.get(dateKey);
  if (custom && custom.limitAmount > 0) {
    return { amount: custom.limitAmount, isCustom: true, note: custom.note };
  }
  return { amount: defaultDailyLimit, isCustom: false };
}

export function evaluateBudgetStatus(spent: number, limit: number): {
  status: BudgetStatus;
  ratio: number;
  percent: number;
  remaining: number;
  overBy: number;
} {
  const safeLimit = limit > 0 ? limit : 1;
  const ratio = spent / safeLimit;
  const percent = Math.round(ratio * 100);
  const remaining = Math.max(0, Number((safeLimit - spent).toFixed(2)));
  const overBy = Math.max(0, Number((spent - safeLimit).toFixed(2)));

  let status: BudgetStatus = 'safe';
  if (spent > safeLimit) {
    status = 'exceeded';
  } else if (ratio >= WARNING_THRESHOLD) {
    status = 'warning';
  }

  return { status, ratio, percent, remaining, overBy };
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function exportExpensesToCsv(expenses: ExpenseRecord[], currency: CurrencyCode): void {
  const headers = ['Date', 'Title', 'Category', 'Type', 'Payment Method', `Amount (${currency})`, 'Note'];
  const escapeCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = expenses.map((e) => [
    e.date,
    escapeCell(e.title),
    e.category,
    e.type === 'need' ? 'Essential' : 'Discretionary',
    e.paymentMethod,
    e.amount.toFixed(2),
    escapeCell(e.note ?? ''),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dayledger-expenses-${getTodayKey()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
