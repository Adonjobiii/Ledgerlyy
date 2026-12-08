'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import type { CurrencyCode, PersonWithSummary, Transaction } from '@/lib/types';
import {
  calculatePeriodSummary,
  formatCurrency,
  formatPercentage,
} from '@/lib/finance';
import { exportStatementExcel, exportStatementPDF } from '@/lib/export';
import { useSettings } from '@/components/SettingsProvider';
import { MonthlyComparisonBarChart } from '@/components/Charts';

type ActivityTx = Transaction & { person_name: string };

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export default function ReportsPage() {
  const { settings, refreshKey, showToast } = useSettings();
  const [transactions, setTransactions] = useState<ActivityTx[]>([]);
  const [people, setPeople] = useState<PersonWithSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'ALL'>(
    'ALL'
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [tRes, pRes] = await Promise.all([
          fetch('/api/transactions'),
          fetch('/api/people'),
        ]);
        const tData = await tRes.json();
        const pData = await pRes.json();
        if (!cancelled) {
          setTransactions(tData.transactions ?? []);
          setPeople(pData.people ?? []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const tx of transactions) {
      years.add(Number(tx.transaction_date.slice(0, 4)));
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions]);

  const currenciesToShow: CurrencyCode[] =
    currencyFilter === 'ALL' ? ['QAR', 'INR'] : [currencyFilter];

  const periodFilteredRows = useMemo(() => {
    return transactions.filter((tx) => {
      if (currencyFilter !== 'ALL' && tx.currency_code !== currencyFilter)
        return false;
      const y = Number(tx.transaction_date.slice(0, 4));
      const m = Number(tx.transaction_date.slice(5, 7));
      if (selectedYear !== 'ALL' && y !== selectedYear) return false;
      if (selectedMonth !== 'ALL' && m !== selectedMonth) return false;
      return true;
    });
  }, [transactions, currencyFilter, selectedYear, selectedMonth]);

  const periodLabel = useMemo(() => {
    const yLabel = selectedYear === 'ALL' ? 'All Years' : String(selectedYear);
    const mLabel =
      selectedMonth === 'ALL'
        ? 'All Months'
        : MONTHS.find((m) => m.value === selectedMonth)?.label ?? '';
    return `${yLabel} · ${mLabel}`;
  }, [selectedYear, selectedMonth]);

  const handleExportPDF = () => {
    exportStatementPDF({
      title: `Ledgerly Financial Statement (${periodLabel})`,
      subtitle: `Currency: ${currencyFilter} · ${periodFilteredRows.length} transaction(s)`,
      currency: currencyFilter,
      rows: periodFilteredRows,
      dateFormat: settings.dateFormat,
      numberFormat: settings.numberFormat,
    });
    showToast('PDF statement downloaded');
  };

  const handleExportExcel = () => {
    exportStatementExcel({
      title: `Ledgerly Statement (${periodLabel})`,
      rows: periodFilteredRows,
      dateFormat: settings.dateFormat,
    });
    showToast('Excel statement downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Monthly, yearly, and all-time statements · {people.length} active
            people
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
          >
            <FileDown className="h-4 w-4 text-[#DC5555]" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-3.5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
        <select
          value={selectedYear}
          onChange={(e) =>
            setSelectedYear(
              e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
            )
          }
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm font-medium focus:outline-none"
        >
          <option value="ALL">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={selectedMonth}
          onChange={(e) =>
            setSelectedMonth(
              e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
            )
          }
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm font-medium focus:outline-none"
        >
          <option value="ALL">All Months</option>
          {MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-1">
          {(['ALL', 'QAR', 'INR'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurrencyFilter(c)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                currencyFilter === c
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {c === 'ALL' ? 'All Currencies' : c}
            </button>
          ))}
        </div>
      </div>

      {/* Per-Currency Report Sections */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]" />
      ) : (
        currenciesToShow.map((curr) => {
          const currTxs = transactions.filter((t) => t.currency_code === curr);
          const sum = calculatePeriodSummary(
            currTxs,
            selectedYear,
            selectedMonth
          );

          // Monthly comparison data for this currency
          const monthMap = new Map<
            string,
            { given: number; received: number }
          >();
          for (const tx of currTxs) {
            const y = Number(tx.transaction_date.slice(0, 4));
            if (selectedYear !== 'ALL' && y !== selectedYear) continue;
            const ym = tx.transaction_date.slice(0, 7);
            const entry = monthMap.get(ym) ?? { given: 0, received: 0 };
            if (tx.transaction_type === 'GIVEN') entry.given += tx.amount;
            else entry.received += tx.amount;
            monthMap.set(ym, entry);
          }
          const chartData = Array.from(monthMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([ym, vals]) => {
              const [y, m] = ym.split('-');
              const label = new Date(
                Number(y),
                Number(m) - 1,
                1
              ).toLocaleDateString('en-US', {
                month: 'short',
                year: '2-digit',
              });
              return { label, ...vals };
            });

          // Per-person breakdown for the selected period
          const personMap = new Map<
            string,
            { person_id: string; name: string; given: number; received: number }
          >();
          for (const tx of currTxs) {
            const y = Number(tx.transaction_date.slice(0, 4));
            const m = Number(tx.transaction_date.slice(5, 7));
            if (selectedYear !== 'ALL' && y !== selectedYear) continue;
            if (selectedMonth !== 'ALL' && m !== selectedMonth) continue;

            const entry = personMap.get(tx.person_id) ?? {
              person_id: tx.person_id,
              name: tx.person_name ?? 'Unknown',
              given: 0,
              received: 0,
            };
            if (tx.transaction_type === 'GIVEN') entry.given += tx.amount;
            else entry.received += tx.amount;
            personMap.set(tx.person_id, entry);
          }
          const personBreakdown = Array.from(personMap.values()).sort((a, b) =>
            a.name.localeCompare(b.name)
          );

          return (
            <div key={curr} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">
                  {curr === 'QAR'
                    ? 'QAR – Qatari Riyal Statement'
                    : 'INR – Indian Rupee Statement'}
                </h2>
                <span className="text-xs text-[var(--text-secondary)]">
                  {sum.lendingCount} given · {sum.repaymentCount} received in
                  period
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Given (Period)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatCurrency(sum.periodGiven, curr, settings.numberFormat)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Received (Period)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#16A36A]">
                    {formatCurrency(
                      sum.periodReceived,
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Net Cash Flow
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold tabular-nums ${
                      sum.netCashFlow > 0
                        ? 'text-[#16A36A]'
                        : sum.netCashFlow < 0
                        ? 'text-[#DC5555]'
                        : ''
                    }`}
                  >
                    {formatCurrency(sum.netCashFlow, curr, settings.numberFormat)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Outstanding (Period End)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatCurrency(
                      sum.outstandingAsOfPeriodEnd,
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Profit / Loss
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold tabular-nums ${
                      sum.periodProfitLossAmount > 0
                        ? 'text-[#16A36A]'
                        : sum.periodProfitLossAmount < 0
                        ? 'text-[#DC5555]'
                        : ''
                    }`}
                  >
                    {formatCurrency(
                      sum.periodProfitLossAmount,
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Period %
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold tabular-nums ${
                      (sum.periodProfitLossPercentage ?? 0) > 0
                        ? 'text-[#16A36A]'
                        : (sum.periodProfitLossPercentage ?? 0) < 0
                        ? 'text-[#DC5555]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {formatPercentage(sum.periodProfitLossPercentage)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
                <h3 className="text-sm font-semibold mb-4">
                  {curr} Monthly Comparison
                </h3>
                <MonthlyComparisonBarChart
                  data={chartData}
                  currency={curr}
                  locale={settings.numberFormat}
                />
              </div>

              {/* Per-Person Breakdown for Selected Period */}
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-semibold">
                      {curr} People Breakdown ({periodLabel})
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Amounts given and received back per person in the selected period
                    </p>
                  </div>
                </div>

                {personBreakdown.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
                    No {curr} transactions in {periodLabel}.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                          <th className="pb-3 font-medium">Person</th>
                          <th className="pb-3 font-medium text-right">Given</th>
                          <th className="pb-3 font-medium text-right">Received Back</th>
                          <th className="pb-3 font-medium text-right">Net</th>
                          <th className="pb-3 font-medium text-right">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-color)]">
                        {personBreakdown.map((row) => {
                          const net = row.received - row.given;
                          const pct =
                            row.given > 0
                              ? ((row.received - row.given) / row.given) * 100
                              : null;
                          return (
                            <tr
                              key={row.person_id}
                              className="hover:bg-[var(--bg-app)]/40"
                            >
                              <td className="py-3 font-medium">
                                <Link
                                  href={`/people/${row.person_id}`}
                                  className="hover:text-[#16A36A] hover:underline"
                                >
                                  {row.name}
                                </Link>
                              </td>
                              <td className="py-3 text-right tabular-nums text-[#DC5555]">
                                {formatCurrency(
                                  row.given,
                                  curr,
                                  settings.numberFormat
                                )}
                              </td>
                              <td className="py-3 text-right tabular-nums text-[#16A36A]">
                                {formatCurrency(
                                  row.received,
                                  curr,
                                  settings.numberFormat
                                )}
                              </td>
                              <td
                                className={`py-3 text-right font-semibold tabular-nums ${
                                  net > 0
                                    ? 'text-[#16A36A]'
                                    : net < 0
                                    ? 'text-[#DC5555]'
                                    : ''
                                }`}
                              >
                                {formatCurrency(net, curr, settings.numberFormat)}
                              </td>
                              <td
                                className={`py-3 text-right font-semibold tabular-nums ${
                                  (pct ?? 0) > 0
                                    ? 'text-[#16A36A]'
                                    : (pct ?? 0) < 0
                                    ? 'text-[#DC5555]'
                                    : 'text-[var(--text-secondary)]'
                                }`}
                              >
                                {formatPercentage(pct)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
