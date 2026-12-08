'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  CheckCircle2,
  Clock,
  TrendingUp,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import type {
  CurrencyCode,
  LoanWithDetails,
  PersonWithSummary,
  Transaction,
  TransactionType,
} from '@/lib/types';
import {
  calculateAccountSummary,
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';
import { syncRepaymentNotifications } from '@/lib/notifications';
import {
  FinancialDonutChart,
  MonthlyComparisonBarChart,
} from '@/components/Charts';
import { PersonModal } from '@/components/PersonModal';
import { TransactionModal } from '@/components/TransactionModal';

type ActivityTx = Transaction & { person_name: string };

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { settings, refreshKey } = useSettings();
  const [people, setPeople] = useState<PersonWithSummary[]>([]);
  const [transactions, setTransactions] = useState<ActivityTx[]>([]);
  const [loans, setLoans] = useState<LoanWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>('QAR');

  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('GIVEN');

  useEffect(() => {
    setActiveCurrency(settings.defaultCurrency);
  }, [settings.defaultCurrency]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [pRes, tRes, lRes] = await Promise.all([
          fetch('/api/people'),
          fetch('/api/transactions'),
          fetch('/api/loans'),
        ]);
        const pData = await pRes.json();
        const tData = await tRes.json();
        const lData = await lRes.json();
        if (!cancelled) {
          setPeople(pData.people ?? []);
          setTransactions(tData.transactions ?? []);
          setLoans(lData.loans ?? []);
          syncRepaymentNotifications(lData.loans ?? [], pData.people ?? []);
        }
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const qarSummary = useMemo(
    () =>
      calculateAccountSummary(
        transactions.filter((t) => t.currency_code === 'QAR')
      ),
    [transactions]
  );

  const inrSummary = useMemo(
    () =>
      calculateAccountSummary(
        transactions.filter((t) => t.currency_code === 'INR')
      ),
    [transactions]
  );

  const currentSummary = activeCurrency === 'QAR' ? qarSummary : inrSummary;

  const peopleOverview = useMemo(() => {
    const total = people.length;
    const withOutstanding = people.filter(
      (p) => p.summary.outstandingBalance > 0
    ).length;
    const settled = people.filter(
      (p) => p.summary.totalGiven > 0 && p.summary.outstandingBalance === 0
    ).length;
    return { total, withOutstanding, settled };
  }, [people]);

  const { upcomingInstalments, overdueInstalments } = useMemo(() => {
    const personNameMap = new Map(
      people.map((p) => [p.person_id, p.full_name])
    );
    const upcoming: {
      instalment_id: string;
      person_id: string;
      person_name: string;
      remainingAmount: number;
      scheduled_date: string;
      currency_code: CurrencyCode;
      status: string;
    }[] = [];
    const overdue: typeof upcoming = [];

    for (const loan of loans) {
      if (loan.currency_code !== activeCurrency) continue;
      for (const inst of loan.instalments) {
        if (inst.remainingAmount <= 0) continue;
        const item = {
          instalment_id: inst.instalment_id,
          person_id: loan.person_id,
          person_name: personNameMap.get(loan.person_id) ?? 'Unknown',
          remainingAmount: inst.remainingAmount,
          scheduled_date: inst.scheduled_date,
          currency_code: loan.currency_code,
          status: inst.status,
        };
        if (inst.isOverdue) {
          overdue.push(item);
        } else {
          upcoming.push(item);
        }
      }
    }
    upcoming.sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
    overdue.sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
    return {
      upcomingInstalments: upcoming.slice(0, 5),
      overdueInstalments: overdue.slice(0, 5),
    };
  }, [loans, people, activeCurrency]);

  const monthlyPerformance = useMemo(() => {
    const map = new Map<string, { given: number; received: number }>();
    const filtered = transactions.filter(
      (t) => t.currency_code === activeCurrency
    );
    for (const tx of filtered) {
      const ym = tx.transaction_date.slice(0, 7); // YYYY-MM
      const entry = map.get(ym) ?? { given: 0, received: 0 };
      if (tx.transaction_type === 'GIVEN') entry.given += tx.amount;
      else entry.received += tx.amount;
      map.set(ym, entry);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([ym, vals]) => {
        const [y, m] = ym.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, 1);
        const label = dateObj.toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit',
        });
        return { label, ...vals };
      });
  }, [transactions, activeCurrency]);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {getGreeting()}, Welcome to Ledgerly
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {todayStr} · Every Loan. Every Payment. Every Detail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPersonModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-app)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Person
          </button>
          <button
            type="button"
            onClick={() => {
              setTxDefaultType('GIVEN');
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC5555] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#c44848] transition-colors"
          >
            <ArrowUpRight className="h-4 w-4" />
            Money Given
          </button>
          <button
            type="button"
            onClick={() => {
              setTxDefaultType('RECEIVED');
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-3.5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] transition-colors"
          >
            <ArrowDownLeft className="h-4 w-4" />
            Money Received
          </button>
        </div>
      </div>

      {/* Currency Switcher for Primary Overview */}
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
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {c === 'QAR' ? 'QAR (ر.ق)' : 'INR (₹)'}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--text-secondary)]">
          Currencies are tracked independently
        </span>
      </div>

      {/* 4 Primary Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href={`/people?currency=${activeCurrency}`}
          className="group rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Total Money Given
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#DC5555]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading
              ? '—'
              : formatCurrency(
                  currentSummary.totalGiven,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] group-hover:underline">
            View {activeCurrency} accounts →
          </p>
        </Link>

        <Link
          href={`/people?currency=${activeCurrency}`}
          className="group rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Total Money Received
            </span>
            <ArrowDownLeft className="h-4 w-4 text-[#16A36A]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#16A36A]">
            {loading
              ? '—'
              : formatCurrency(
                  currentSummary.totalReceived,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] group-hover:underline">
            View repayments →
          </p>
        </Link>

        <Link
          href={`/people?currency=${activeCurrency}&filter=outstanding`}
          className="group rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Outstanding Balance
            </span>
            <Clock className="h-4 w-4 text-[var(--text-secondary)]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading
              ? '—'
              : formatCurrency(
                  currentSummary.outstandingBalance,
                  activeCurrency,
                  settings.numberFormat
                )}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] group-hover:underline">
            Pending recovery →
          </p>
        </Link>

        <Link
          href={`/reports?currency=${activeCurrency}`}
          className="group rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Profit / Loss ({activeCurrency})
            </span>
            {(currentSummary.profitLossPercentage ?? 0) >= 0 ? (
              <TrendingUp className="h-4 w-4 text-[#16A36A]" />
            ) : (
              <TrendingDown className="h-4 w-4 text-[#DC5555]" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p
              className={`text-2xl font-bold tabular-nums ${
                currentSummary.profitLossAmount > 0
                  ? 'text-[#16A36A]'
                  : currentSummary.profitLossAmount < 0
                  ? 'text-[#DC5555]'
                  : ''
              }`}
            >
              {loading
                ? '—'
                : formatCurrency(
                    currentSummary.profitLossAmount,
                    activeCurrency,
                    settings.numberFormat
                  )}
            </p>
            <span
              className={`text-xs font-semibold tabular-nums rounded-full px-2 py-0.5 ${
                (currentSummary.profitLossPercentage ?? 0) > 0
                  ? 'bg-[#16A36A]/15 text-[#16A36A]'
                  : (currentSummary.profitLossPercentage ?? 0) < 0
                  ? 'bg-[#DC5555]/15 text-[#DC5555]'
                  : 'bg-[var(--bg-app)] text-[var(--text-secondary)]'
              }`}
            >
              {formatPercentage(currentSummary.profitLossPercentage)}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)] group-hover:underline">
            View financial reports →
          </p>
        </Link>
      </div>

      {/* Charts & People Overview Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Donut Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">
                {activeCurrency} Collection Breakdown
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Total given vs received and outstanding balance
              </p>
            </div>
          </div>
          <FinancialDonutChart
            totalGiven={currentSummary.totalGiven}
            totalReceived={currentSummary.totalReceived}
            outstandingBalance={currentSummary.outstandingBalance}
            currency={activeCurrency}
            locale={settings.numberFormat}
            profitLossPercentage={currentSummary.profitLossPercentage}
          />
        </div>

        {/* People Overview */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold mb-1">People Overview</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-5">
              Account status across all borrowers
            </p>
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-app)] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-[#244638] dark:text-[#A3E6BD]" />
                  <span className="text-sm font-medium">Total People</span>
                </div>
                <span className="text-base font-bold tabular-nums">
                  {peopleOverview.total}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-app)] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#DC5555]" />
                  <span className="text-sm font-medium">With Outstanding</span>
                </div>
                <span className="text-base font-bold tabular-nums text-[#DC5555]">
                  {peopleOverview.withOutstanding}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-app)] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A36A]" />
                  <span className="text-sm font-medium">Fully Settled</span>
                </div>
                <span className="text-base font-bold tabular-nums text-[#16A36A]">
                  {peopleOverview.settled}
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/people"
            className="mt-5 block w-full rounded-xl border border-[var(--border-color)] py-2.5 text-center text-sm font-medium hover:bg-[var(--bg-app)] transition-colors"
          >
            Manage All People
          </Link>
        </div>
      </div>

      {/* Currency-wise Overview (QAR & INR side-by-side) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { code: 'QAR' as CurrencyCode, label: 'QAR – Qatari Riyal (ر.ق)', sum: qarSummary },
          { code: 'INR' as CurrencyCode, label: 'INR – Indian Rupee (₹)', sum: inrSummary },
        ].map(({ code, label, sum }) => (
          <div
            key={code}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#16A36A]" />
                <h3 className="text-sm font-semibold">{label}</h3>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums rounded-full px-2.5 py-0.5 ${
                  (sum.profitLossPercentage ?? 0) > 0
                    ? 'bg-[#16A36A]/15 text-[#16A36A]'
                    : (sum.profitLossPercentage ?? 0) < 0
                    ? 'bg-[#DC5555]/15 text-[#DC5555]'
                    : 'bg-[var(--bg-app)] text-[var(--text-secondary)]'
                }`}
              >
                {formatPercentage(sum.profitLossPercentage)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Given</p>
                <p className="font-semibold tabular-nums mt-0.5">
                  {formatCurrency(sum.totalGiven, code, settings.numberFormat)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Received</p>
                <p className="font-semibold tabular-nums text-[#16A36A] mt-0.5">
                  {formatCurrency(sum.totalReceived, code, settings.numberFormat)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Outstanding</p>
                <p className="font-semibold tabular-nums mt-0.5">
                  {formatCurrency(
                    sum.outstandingBalance,
                    code,
                    settings.numberFormat
                  )}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly Performance & Recent Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <h2 className="text-base font-semibold mb-1">
            Monthly Financial Performance ({activeCurrency})
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            Money given vs money received over recent months
          </p>
          <MonthlyComparisonBarChart
            data={monthlyPerformance}
            currency={activeCurrency}
            locale={settings.numberFormat}
          />
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Recent Activities</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Latest lending & repayment transactions
              </p>
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-[#16A36A] hover:underline"
            >
              View all
            </Link>
          </div>

          {transactions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
              No transactions recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {transactions.slice(0, 6).map((tx) => (
                <Link
                  key={tx.transaction_id}
                  href={`/people/${tx.person_id}`}
                  className="flex items-center justify-between py-3 hover:bg-[var(--bg-app)]/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        tx.transaction_type === 'GIVEN'
                          ? 'bg-[#DC5555]/10 text-[#DC5555]'
                          : 'bg-[#16A36A]/10 text-[#16A36A]'
                      }`}
                    >
                      {tx.transaction_type === 'GIVEN' ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {tx.person_name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {tx.transaction_type === 'GIVEN'
                          ? 'Money Given'
                          : 'Money Received'}{' '}
                        · {formatDate(tx.transaction_date, settings.dateFormat)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums shrink-0 ${
                      tx.transaction_type === 'GIVEN'
                        ? 'text-[#DC5555]'
                        : 'text-[#16A36A]'
                    }`}
                  >
                    {tx.transaction_type === 'GIVEN' ? '-' : '+'}
                    {formatCurrency(
                      tx.amount,
                      tx.currency_code,
                      settings.numberFormat
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming & Overdue Instalments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <h2 className="text-base font-semibold mb-1">
            Upcoming Instalments ({activeCurrency})
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            Scheduled repayments due soon
          </p>
          {upcomingInstalments.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
              No upcoming {activeCurrency} instalments.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {upcomingInstalments.map((item) => (
                <Link
                  key={item.instalment_id}
                  href={`/people/${item.person_id}`}
                  className="flex items-center justify-between py-3 hover:bg-[var(--bg-app)]/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium">{item.person_name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Due {formatDate(item.scheduled_date, settings.dateFormat)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatCurrency(
                      item.remainingAmount,
                      item.currency_code,
                      settings.numberFormat
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <h2 className="text-base font-semibold mb-1 text-[#DC5555]">
            Overdue Instalments ({activeCurrency})
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            Past-due scheduled payments with remaining balance
          </p>
          {overdueInstalments.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
              No overdue {activeCurrency} instalments.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {overdueInstalments.map((item) => (
                <Link
                  key={item.instalment_id}
                  href={`/people/${item.person_id}`}
                  className="flex items-center justify-between py-3 hover:bg-[var(--bg-app)]/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium">{item.person_name}</p>
                    <p className="text-xs text-[#DC5555]">
                      Overdue since{' '}
                      {formatDate(item.scheduled_date, settings.dateFormat)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-[#DC5555]">
                    {formatCurrency(
                      item.remainingAmount,
                      item.currency_code,
                      settings.numberFormat
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <PersonModal
        open={personModalOpen}
        onClose={() => setPersonModalOpen(false)}
        onSuccess={() => {}}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSuccess={() => {}}
        defaultType={txDefaultType}
        people={people}
      />
    </div>
  );
}
