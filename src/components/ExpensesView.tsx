import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  CurrencyCode,
  ExpenseCategory,
  ExpenseRecord,
} from '../types/expense';
import {
  exportExpensesToCsv,
  formatCurrency,
  formatReadableDate,
  getTodayKey,
  shiftDateKey,
} from '../lib/format';

interface ExpensesViewProps {
  expenses: ExpenseRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onOpenAdd: () => void;
  onEditExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expense: ExpenseRecord) => Promise<void>;
}

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
type TypeFilter = 'all' | 'need' | 'want';

export function ExpensesView({
  expenses,
  currency,
  loading,
  onOpenAdd,
  onEditExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [rangeFilter, setRangeFilter] = useState<DateRangeFilter>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const today = getTodayKey();
    const min7 = shiftDateKey(today, -6);
    const min30 = shiftDateKey(today, -29);
    const needle = searchTerm.trim().toLowerCase();

    return expenses.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (rangeFilter === 'today' && item.date !== today) return false;
      if (rangeFilter === '7d' && item.date < min7) return false;
      if (rangeFilter === '30d' && item.date < min30) return false;
      if (needle) {
        const hay = `${item.title} ${item.category} ${item.note ?? ''} ${item.paymentMethod}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [expenses, searchTerm, categoryFilter, typeFilter, rangeFilter]);

  const totals = useMemo(() => {
    let sum = 0;
    let wants = 0;
    filtered.forEach((e) => {
      sum += e.amount;
      if (e.type === 'want') wants += e.amount;
    });
    return { sum, wants };
  }, [filtered]);

  const handleDelete = async (expense: ExpenseRecord) => {
    setDeletingId(expense.id);
    try {
      await onDeleteExpense(expense);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[#0F172A]">
            Expense ledger
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'record' : 'records'} · Total {formatCurrency(totals.sum, currency)} · Discretionary {formatCurrency(totals.wants, currency)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportExpensesToCsv(filtered, currency)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-white border border-[#E5E7EB] rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add expense
          </button>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Search purchases, notes, or categories..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ExpenseCategory | 'All')}
            className="h-9 px-3 text-xs font-medium text-[#334155] bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by date range"
            value={rangeFilter}
            onChange={(e) => setRangeFilter(e.target.value as DateRangeFilter)}
            className="h-9 px-3 text-xs font-medium text-[#334155] bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>

          <div className="flex items-center p-0.5 bg-[#F1F5F9] rounded-lg">
            {([
              ['all', 'All'],
              ['need', 'Essential'],
              ['want', 'Discretionary'],
            ] as [TypeFilter, string][]).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 h-8 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === val
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A] mb-1">
              {expenses.length === 0 ? 'Your ledger is empty' : 'No matching expenses'}
            </p>
            <p className="text-xs text-[#64748B] mb-5">
              {expenses.length === 0
                ? 'Start recording your daily spending to see trends and prevent overspending.'
                : 'Try adjusting your search or filter selections.'}
            </p>
            {expenses.length === 0 && (
              <button
                type="button"
                onClick={onOpenAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add expense
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-5 whitespace-nowrap">Date</th>
                  <th className="py-3 px-5 whitespace-nowrap">Item</th>
                  <th className="py-3 px-5 whitespace-nowrap">Category</th>
                  <th className="py-3 px-5 whitespace-nowrap">Type</th>
                  <th className="py-3 px-5 whitespace-nowrap">Method</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Amount</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                      {formatReadableDate(item.date, 'short')}
                    </td>
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#0F172A] truncate max-w-[260px]">{item.title}</p>
                      {item.note && (
                        <p className="text-xs text-[#64748B] truncate max-w-[260px]">{item.note}</p>
                      )}
                    </td>
                    <td className="py-3 px-5 text-xs text-[#475569] whitespace-nowrap">{item.category}</td>
                    <td
                      className={`py-3 px-5 text-xs whitespace-nowrap font-medium ${
                        item.type === 'want' ? 'text-[#B45309]' : 'text-[#475569]'
                      }`}
                    >
                      {item.type === 'want' ? 'Discretionary' : 'Essential'}
                    </td>
                    <td className="py-3 px-5 text-xs text-[#64748B] capitalize whitespace-nowrap">
                      {item.paymentMethod}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums font-semibold text-[#0F172A] text-right whitespace-nowrap">
                      {formatCurrency(item.amount, currency)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditExpense(item)}
                          aria-label={`Edit ${item.title}`}
                          className="w-8 h-8 rounded-md inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          aria-label={`Delete ${item.title}`}
                          className="w-8 h-8 rounded-md inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
