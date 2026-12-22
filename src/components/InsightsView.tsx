import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CurrencyCode, DailyLimitRecord, ExpenseRecord } from '../types/expense';
import {
  evaluateBudgetStatus,
  formatCurrency,
  formatReadableDate,
  getEffectiveLimit,
  getRecentDateKeys,
} from '../lib/format';

interface InsightsViewProps {
  expenses: ExpenseRecord[];
  defaultDailyLimit: number;
  customLimitsMap: Map<string, DailyLimitRecord>;
  currency: CurrencyCode;
}

export function InsightsView({
  expenses,
  defaultDailyLimit,
  customLimitsMap,
  currency,
}: InsightsViewProps) {
  const daily14 = useMemo(() => {
    const keys = getRecentDateKeys(14);
    let totalSpent = 0;
    let totalLimit = 0;
    let exceededDays = 0;
    let warningDays = 0;

    const data = keys.map((key) => {
      const spent = Number(
        expenses
          .filter((e) => e.date === key)
          .reduce((s, e) => s + e.amount, 0)
          .toFixed(2)
      );
      const limit = getEffectiveLimit(key, defaultDailyLimit, customLimitsMap).amount;
      const evalRes = evaluateBudgetStatus(spent, limit);
      totalSpent += spent;
      totalLimit += limit;
      if (evalRes.status === 'exceeded') exceededDays += 1;
      if (evalRes.status === 'warning') warningDays += 1;

      return {
        dateKey: key,
        label: formatReadableDate(key, 'short'),
        spent,
        limit,
        status: evalRes.status,
      };
    });

    return {
      data,
      totalSpent,
      totalLimit,
      exceededDays,
      warningDays,
      avgDaily: totalSpent / 14,
    };
  }, [expenses, defaultDailyLimit, customLimitsMap]);

  const needVsWant = useMemo(() => {
    let need = 0;
    let want = 0;
    expenses.forEach((e) => {
      if (e.type === 'need') need += e.amount;
      else want += e.amount;
    });
    const total = need + want;
    return {
      need,
      want,
      total,
      needPct: total > 0 ? Math.round((need / total) * 100) : 0,
      wantPct: total > 0 ? Math.round((want / total) * 100) : 0,
    };
  }, [expenses]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    });
    const rows = Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => b.amount - a.amount);
    const maxVal = rows[0]?.amount ?? 1;
    const total = rows.reduce((s, r) => s + r.amount, 0) || 1;
    return rows.map((r) => ({
      ...r,
      widthPct: (r.amount / maxVal) * 100,
      sharePct: Math.round((r.amount / total) * 100),
    }));
  }, [expenses]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[#0F172A]">
          Spending insights
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Spot overspending days and see how much goes toward discretionary purchases.
        </p>
      </div>

      {/* Summary metrics strip */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-[#E5E7EB]">
        <div className="lg:pr-6">
          <p className="text-xs text-[#64748B] mb-1">14-day total spent</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatCurrency(daily14.totalSpent, currency)}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            of {formatCurrency(daily14.totalLimit, currency)} combined budget
          </p>
        </div>
        <div className="lg:px-6">
          <p className="text-xs text-[#64748B] mb-1">Average daily spend</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatCurrency(daily14.avgDaily, currency)}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            Default limit {formatCurrency(defaultDailyLimit, currency)}
          </p>
        </div>
        <div className="lg:px-6">
          <p className="text-xs text-[#64748B] mb-1">Warning days (80%–100%)</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B45309]">
            {daily14.warningDays}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">in the last 14 days</p>
        </div>
        <div className="lg:pl-6">
          <p className="text-xs text-[#64748B] mb-1">Over-limit days</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C]">
            {daily14.exceededDays}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">exceeded daily cap</p>
        </div>
      </section>

      {/* 14-day Composed Chart */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6">
        <div className="mb-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">14-day spend vs daily limit</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Dashed line tracks your effective limit for each date, including custom overrides.
          </p>
        </div>

        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={daily14.data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="#F1F5F9" vertical={false} />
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
                cursor={{ fill: '#F8FAFC' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E5E7EB',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'IBM Plex Mono, monospace',
                }}
                formatter={(value: unknown, name: unknown) => [
                  formatCurrency(Number(value ?? 0), currency),
                  name === 'limit' ? 'Daily limit' : 'Spent',
                ]}
              />
              <Bar dataKey="spent" radius={[4, 4, 0, 0]} maxBarSize={28}>
                {daily14.data.map((entry) => (
                  <Cell
                    key={entry.dateKey}
                    fill={
                      entry.status === 'exceeded'
                        ? '#B91C1C'
                        : entry.status === 'warning'
                          ? '#B45309'
                          : '#15803D'
                    }
                  />
                ))}
              </Bar>
              <Line
                type="stepAfter"
                dataKey="limit"
                stroke="#0F172A"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Need vs Want + Category breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Essential vs discretionary</h2>
          <p className="text-xs text-[#64748B] mb-6">
            Lower your discretionary share to stop wasting money on unplanned buys.
          </p>

          {needVsWant.total === 0 ? (
            <p className="text-xs text-[#64748B] py-6">Add expenses to see your breakdown.</p>
          ) : (
            <div className="space-y-5">
              <div className="h-4 w-full rounded-full overflow-hidden flex bg-[#F1F5F9]">
                <div
                  className="bg-[#0F766E] h-full transition-[width] duration-200"
                  style={{ width: `${needVsWant.needPct}%` }}
                />
                <div
                  className="bg-[#B45309] h-full transition-[width] duration-200"
                  style={{ width: `${needVsWant.wantPct}%` }}
                />
              </div>

              <div className="divide-y divide-[#F1F5F9] text-sm">
                <div className="py-3 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[#0F172A] font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E]" />
                    Essential (needs)
                  </span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    {formatCurrency(needVsWant.need, currency)}{' '}
                    <span className="text-xs text-[#64748B]">({needVsWant.needPct}%)</span>
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[#0F172A] font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#B45309]" />
                    Discretionary (wants)
                  </span>
                  <span className="font-mono tabular-nums text-[#B45309] font-semibold">
                    {formatCurrency(needVsWant.want, currency)}{' '}
                    <span className="text-xs text-[#64748B] font-normal">({needVsWant.wantPct}%)</span>
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E5E7EB] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Spending by category</h2>
          <p className="text-xs text-[#64748B] mb-6">
            All recorded expenses grouped by category.
          </p>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[#64748B] py-6">No category data recorded yet.</p>
          ) : (
            <ul className="space-y-4">
              {categoryBreakdown.map((row) => (
                <li key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#0F172A]">{row.category}</span>
                    <span className="font-mono tabular-nums text-[#475569]">
                      {formatCurrency(row.amount, currency)} · {row.sharePct}%
                    </span>
                  </div>
                  <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F172A] rounded-full transition-[width] duration-200"
                      style={{ width: `${row.widthPct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
