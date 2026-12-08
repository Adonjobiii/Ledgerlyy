'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  BarChart3,
  TrendingDown,
  TrendingUp,
  Calendar,
} from 'lucide-react';
import type {
  CurrencyCode,
  InvestmentStatus,
  InvestmentWithDetails,
} from '@/lib/types';
import {
  calculateInvestmentSummary,
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';
import { InvestmentModal } from '@/components/InvestmentModal';

type SortOption =
  | 'INVESTED_DESC'
  | 'RETURNED_DESC'
  | 'OUTSTANDING_DESC'
  | 'LOSS_DESC'
  | 'DATE_DESC'
  | 'NAME_ASC';

const STATUS_BADGES: Record<InvestmentStatus, { label: string; cls: string }> = {
  ACTIVE: {
    label: 'ACTIVE',
    cls: 'bg-[var(--bg-app)] text-[var(--text-secondary)]',
  },
  PARTIALLY_RECOVERED: {
    label: 'PARTIALLY RECOVERED',
    cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
  FULLY_RECOVERED: {
    label: 'FULLY RECOVERED',
    cls: 'bg-[#16A36A]/15 text-[#16A36A]',
  },
  LOSS_CLOSED: {
    label: 'LOSS CLOSED',
    cls: 'bg-[#DC5555]/15 text-[#DC5555]',
  },
  PROFITABLE: {
    label: 'PROFITABLE',
    cls: 'bg-[#16A36A]/20 text-[#16A36A]',
  },
};

export default function InvestmentsPage() {
  const { settings, refreshKey } = useSettings();
  const [investments, setInvestments] = useState<InvestmentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>('QAR');

  const [search, setSearch] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'ALL'>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<InvestmentStatus | 'ALL'>(
    'ALL'
  );
  const [sortBy, setSortBy] = useState<SortOption>('DATE_DESC');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setActiveCurrency(settings.defaultCurrency);
  }, [settings.defaultCurrency]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/investments');
        const data = await res.json();
        if (!cancelled) setInvestments(data.investments ?? []);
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

  const currencySummary = useMemo(() => {
    const filtered = investments.filter(
      (i) => i.currency_code === activeCurrency
    );
    const allRecs = filtered.flatMap((i) => i.recoveries);
    const allLosses = filtered.flatMap((i) => i.losses);
    return calculateInvestmentSummary(filtered, allRecs, allLosses);
  }, [investments, activeCurrency]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = investments.filter((inv) => {
      if (
        q &&
        !inv.investment_name.toLowerCase().includes(q) &&
        !(inv.description ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (currencyFilter !== 'ALL' && inv.currency_code !== currencyFilter)
        return false;
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'INVESTED_DESC':
          return b.summary.totalInvested - a.summary.totalInvested;
        case 'RETURNED_DESC':
          return b.summary.totalReturned - a.summary.totalReturned;
        case 'OUTSTANDING_DESC':
          return b.summary.outstandingAmount - a.summary.outstandingAmount;
        case 'LOSS_DESC':
          return b.summary.realisedLoss - a.summary.realisedLoss;
        case 'NAME_ASC':
          return a.investment_name.localeCompare(b.investment_name);
        default:
          return b.investment_date.localeCompare(a.investment_date);
      }
    });
    return list;
  }, [investments, search, currencyFilter, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Investment Loss Tracker
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track investments, recoveries, outstanding amounts and realised
            losses independently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/investments/reports"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
          >
            <BarChart3 className="h-4 w-4 text-[#16A36A]" />
            Reports &amp; Export
          </Link>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <Plus className="h-4 w-4" />
            Add Investment
          </button>
        </div>
      </div>

      {/* Independent Currency Switcher */}
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1">
          {(['QAR', 'INR'] as CurrencyCode[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveCurrency(c)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                activeCurrency === c
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {c === 'QAR' ? 'QAR (ر.ق)' : 'INR (₹)'}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--text-secondary)]">
          Isolated from Lending Ledger
        </span>
      </div>

      {/* 6 Financial Summary Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Invested
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {loading
              ? '—'
              : formatCurrency(
                  currencySummary.totalInvested,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Returned
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#16A36A]">
            {loading
              ? '—'
              : formatCurrency(
                  currencySummary.totalReturned,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Outstanding Amount
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {loading
              ? '—'
              : formatCurrency(
                  currencySummary.outstandingAmount,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Realised Loss
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#DC5555]">
            {loading
              ? '—'
              : formatCurrency(
                  currencySummary.realisedLoss,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Actual Profit
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#16A36A]">
            {loading
              ? '—'
              : formatCurrency(
                  currencySummary.actualProfit,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Profit / Loss %
            </p>
            {(currencySummary.profitLossPercentage ?? 0) >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-[#16A36A]" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-[#DC5555]" />
            )}
          </div>
          <p
            className={`mt-1.5 text-lg font-bold tabular-nums ${
              (currencySummary.profitLossPercentage ?? 0) > 0
                ? 'text-[#16A36A]'
                : (currencySummary.profitLossPercentage ?? 0) < 0
                ? 'text-[#DC5555]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {loading
              ? '—'
              : formatPercentage(currencySummary.profitLossPercentage)}
          </p>
        </div>
      </div>

      {/* Search, Filter & Sort Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investments..."
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] pl-10 pr-3.5 py-2 text-sm focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currencyFilter}
            onChange={(e) =>
              setCurrencyFilter(e.target.value as CurrencyCode | 'ALL')
            }
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-2.5 py-1.5 text-xs font-medium focus:outline-none"
          >
            <option value="ALL">All Currencies</option>
            <option value="QAR">QAR</option>
            <option value="INR">INR</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as InvestmentStatus | 'ALL')
            }
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-2.5 py-1.5 text-xs font-medium focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PARTIALLY_RECOVERED">Partially Recovered</option>
            <option value="FULLY_RECOVERED">Fully Recovered</option>
            <option value="LOSS_CLOSED">Loss Closed</option>
            <option value="PROFITABLE">Profitable</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-2.5 py-1.5 text-xs font-medium focus:outline-none"
          >
            <option value="DATE_DESC">Sort: Latest Date</option>
            <option value="INVESTED_DESC">Highest Invested</option>
            <option value="RETURNED_DESC">Highest Returned</option>
            <option value="OUTSTANDING_DESC">Highest Outstanding</option>
            <option value="LOSS_DESC">Highest Realised Loss</option>
            <option value="NAME_ASC">Alphabetical (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Investments Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]"
            />
          ))}
        </div>
      ) : filteredList.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] py-16 px-4 text-center">
          <h3 className="text-base font-semibold">No investments recorded yet.</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-sm">
            Add your first investment to track recoveries, outstanding amounts,
            and realised losses independently.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <Plus className="h-4 w-4" />
            Add Investment
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredList.map((inv) => {
            const badge = STATUS_BADGES[inv.status];
            return (
              <Link
                key={inv.investment_id}
                href={`/investments/${inv.investment_id}`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold group-hover:text-[#16A36A] transition-colors">
                        {inv.investment_name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <Calendar className="h-3 w-3" />
                        {formatDate(inv.investment_date, settings.dateFormat)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#14251F] px-2 py-0.5 text-[11px] font-semibold text-[#A3E6BD] shrink-0">
                      {inv.currency_code}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-color)] pt-3 text-xs">
                    <div>
                      <p className="text-[var(--text-secondary)]">Invested</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatCurrency(
                          inv.summary.totalInvested,
                          inv.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Returned</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-[#16A36A]">
                        {formatCurrency(
                          inv.summary.totalReturned,
                          inv.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Outstanding</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatCurrency(
                          inv.summary.outstandingAmount,
                          inv.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Realised Loss</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-[#DC5555]">
                        {formatCurrency(
                          inv.summary.realisedLoss,
                          inv.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-color)] pt-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      (inv.summary.profitLossPercentage ?? 0) > 0
                        ? 'text-[#16A36A]'
                        : (inv.summary.profitLossPercentage ?? 0) < 0
                        ? 'text-[#DC5555]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {formatPercentage(inv.summary.profitLossPercentage)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <InvestmentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {}}
      />
    </div>
  );
}
