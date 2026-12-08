'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Edit2,
  Trash2,
  Phone,
  MapPin,
  Calendar,
} from 'lucide-react';
import type {
  LoanWithDetails,
  PersonWithSummary,
  Transaction,
  TransactionType,
} from '@/lib/types';
import {
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';
import { FinancialDonutChart } from '@/components/Charts';
import { PersonModal } from '@/components/PersonModal';
import { TransactionModal } from '@/components/TransactionModal';
import { RepaymentSchedulePanel } from '@/components/RepaymentSchedulePanel';

export default function PersonProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { settings, updateSettings, refreshKey, showToast, triggerRefresh } = useSettings();
  const [localRate, setLocalRate] = useState<string>('');

  const [person, setPerson] = useState<PersonWithSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loans, setLoans] = useState<LoanWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const scheduleRef = React.useRef<HTMLDivElement>(null);

  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [sortAsc, setSortAsc] = useState(false);

  const [editPersonOpen, setEditPersonOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('GIVEN');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    if (person?.qar_to_inr_rate !== undefined && person?.qar_to_inr_rate !== null) {
      setLocalRate(String(person.qar_to_inr_rate));
    } else {
      setLocalRate('');
    }
  }, [person?.person_id, person?.qar_to_inr_rate]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [res, loansRes] = await Promise.all([
          fetch(`/api/people/${params.id}`),
          fetch(`/api/loans?personId=${params.id}`),
        ]);
        if (!res.ok) {
          router.push('/people');
          return;
        }
        const data = await res.json();
        const loansData = await loansRes.json();
        if (!cancelled) {
          setPerson(data.person);
          setTransactions(data.transactions ?? []);
          setLoans(loansData.loans ?? []);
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
  }, [params.id, refreshKey, router]);

  const visibleTransactions = useMemo(() => {
    let list = transactions;
    if (typeFilter !== 'ALL') {
      list = list.filter((t) => t.transaction_type === typeFilter);
    }
    return [...list].sort((a, b) =>
      sortAsc
        ? a.transaction_date.localeCompare(b.transaction_date)
        : b.transaction_date.localeCompare(a.transaction_date)
    );
  }, [transactions, typeFilter, sortAsc]);

  const handleDeleteTx = async (txId: string) => {
    if (!confirm('Delete this transaction? This cannot be undone.')) return;
    const res = await fetch(`/api/transactions/${txId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('Transaction deleted');
      triggerRefresh();
    } else {
      showToast('Failed to delete transaction', 'error');
    }
  };

  if (loading || !person) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const s = person.summary;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/people"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to People
      </Link>

      {/* Profile Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">
              {person.full_name}
            </h1>
            <span className="rounded-lg bg-[#14251F] px-2.5 py-0.5 text-xs font-semibold text-[#A3E6BD]">
              {person.currency_code}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              {person.phone_number}
            </span>
            {person.address && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {person.address}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Created {formatDate(person.created_at, settings.dateFormat)}
            </span>
          </div>
          {person.notes && (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {person.notes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setEditPersonOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
          >
            <Edit2 className="h-4 w-4" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxDefaultType('GIVEN');
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC5555] px-4 py-2 text-sm font-medium text-white hover:bg-[#c44848]"
          >
            <ArrowUpRight className="h-4 w-4" />
            Money Given
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxDefaultType('RECEIVED');
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <ArrowDownLeft className="h-4 w-4" />
            Money Received
          </button>
        </div>
      </div>

      {/* 5 Individual Financial Summary Cards */}
      {person.currency_code === 'QAR' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-3">
          <div>
            <p className="text-xs font-semibold">Today&apos;s QAR → INR Rate</p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Enter rate to calculate INR equivalents below (1 QAR = ? INR)
            </p>
          </div>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Enter rate"
            value={localRate}
            onChange={(e) => {
              const raw = e.target.value;
              setLocalRate(raw);
              if (raw === '') {
                fetch(`/api/people/${person.person_id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ qar_to_inr_rate: null }),
                });
                return;
              }
              const val = Number(raw);
              if (Number.isFinite(val) && val > 0) {
                fetch(`/api/people/${person.person_id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ qar_to_inr_rate: val }),
                });
              }
            }}
            className="w-32 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-1.5 text-sm text-right tabular-nums focus:border-[#244638] focus:outline-none"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Given
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {formatCurrency(
              s.totalGiven,
              person.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            scheduleRef.current?.scrollIntoView({ behavior: 'smooth' })
          }
          className="rounded-2xl border border-[#16A36A]/40 bg-[var(--bg-card)] p-4 text-left transition-all hover:border-[#16A36A] hover:shadow-sm cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Received (Click)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-[#16A36A]">
            {formatCurrency(
              s.totalReceived,
              person.currency_code,
              settings.numberFormat
            )}
          </p>
          <p className="mt-1 text-[10px] font-medium text-[#16A36A]">
            Manage instalments →
          </p>
        </button>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Outstanding Balance
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {formatCurrency(
              s.outstandingBalance,
              person.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Total Received (INR)
          </p>
          {person.currency_code === 'QAR' && !(Number(localRate) > 0) ? (
            <>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[var(--text-secondary)]">
                —
              </p>
              <p className="mt-1 text-[10px] text-[var(--text-secondary)]">
                Enter rate above
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#16A36A]">
                {formatCurrency(
                  person.currency_code === 'QAR'
                    ? s.totalReceived * Number(localRate)
                    : s.totalReceived,
                  'INR',
                  settings.numberFormat
                )}
              </p>
              {person.currency_code === 'QAR' && (
                <p className="mt-1 text-[10px] text-[var(--text-secondary)] tabular-nums">
                  Rate: 1 QAR = {localRate} INR
                </p>
              )}
            </>
          )}
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Profit / Loss (INR)
          </p>
          {person.currency_code === 'QAR' && !(Number(localRate) > 0) ? (
            <>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[var(--text-secondary)]">
                —
              </p>
              <p className="mt-1 text-[10px] text-[var(--text-secondary)]">
                Enter rate above
              </p>
            </>
          ) : (
            (() => {
              const actualDiff = s.totalReceived - s.totalGiven;
              const profitLossInr =
                person.currency_code === 'QAR'
                  ? actualDiff * Number(localRate)
                  : actualDiff;
              return (
                <>
                  <p
                    className={`mt-1.5 text-xl font-bold tabular-nums ${
                      profitLossInr > 0
                        ? 'text-[#16A36A]'
                        : profitLossInr < 0
                        ? 'text-[#DC5555]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {formatCurrency(profitLossInr, 'INR', settings.numberFormat)}
                  </p>
                  {person.currency_code === 'QAR' && (
                    <p className="mt-1 text-[10px] text-[var(--text-secondary)] tabular-nums">
                      Rate: 1 QAR = {localRate} INR
                    </p>
                  )}
                </>
              );
            })()
          )}
        </div>
      </div>

      {/* Repayment Schedule Section */}
      <div ref={scheduleRef} className="space-y-4 scroll-mt-6">
        <div>
          <h2 className="text-lg font-semibold">Repayment Schedule</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Track scheduled instalments, partial payments, and collection status
          </p>
        </div>
        <RepaymentSchedulePanel
          loans={loans}
          currency={person.currency_code}
          onRefresh={triggerRefresh}
        />
      </div>

      {/* Individual Financial Chart */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <h2 className="text-base font-semibold mb-4">
          Account Breakdown ({person.currency_code})
        </h2>
        <FinancialDonutChart
          totalGiven={s.totalGiven}
          totalReceived={s.totalReceived}
          outstandingBalance={s.outstandingBalance}
          currency={person.currency_code}
          locale={settings.numberFormat}
          profitLossPercentage={s.profitLossPercentage}
        />
      </div>

      {/* Transaction History */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold">Transaction History</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Complete chronological record for {person.full_name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'GIVEN', 'RECEIVED'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  typeFilter === t
                    ? 'bg-[#14251F] text-[#A3E6BD]'
                    : 'bg-[var(--bg-app)] text-[var(--text-secondary)]'
                }`}
              >
                {t === 'ALL'
                  ? 'All'
                  : t === 'GIVEN'
                  ? 'Money Given'
                  : 'Money Received'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSortAsc((v) => !v)}
              className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-app)]"
            >
              Date: {sortAsc ? 'Oldest First' : 'Newest First'}
            </button>
          </div>
        </div>

        {visibleTransactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
            No transactions found. Use &ldquo;Money Given&rdquo; or &ldquo;Money
            Received&rdquo; to record one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium">Type</th>
                  <th className="pb-3 font-medium">Description</th>
                  <th className="pb-3 font-medium">Notes</th>
                  <th className="pb-3 font-medium text-right">Amount</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {visibleTransactions.map((tx) => (
                  <tr key={tx.transaction_id} className="hover:bg-[var(--bg-app)]/40">
                    <td className="py-3 whitespace-nowrap tabular-nums">
                      {formatDate(tx.transaction_date, settings.dateFormat)}
                    </td>
                    <td className="py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          tx.transaction_type === 'GIVEN'
                            ? 'bg-[#DC5555]/10 text-[#DC5555]'
                            : 'bg-[#16A36A]/10 text-[#16A36A]'
                        }`}
                      >
                        {tx.transaction_type === 'GIVEN'
                          ? 'Money Given'
                          : 'Money Received'}
                      </span>
                    </td>
                    <td className="py-3">{tx.description ?? '—'}</td>
                    <td className="py-3 text-[var(--text-secondary)]">
                      {tx.notes ?? '—'}
                    </td>
                    <td
                      className={`py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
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
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setTxModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                          title="Edit transaction"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTx(tx.transaction_id)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[#DC5555]/10 hover:text-[#DC5555]"
                          title="Delete transaction"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <PersonModal
        open={editPersonOpen}
        onClose={() => setEditPersonOpen(false)}
        onSuccess={() => {}}
        initialPerson={person}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSuccess={() => {}}
        defaultType={txDefaultType}
        fixedPerson={person}
        initialTransaction={editingTx}
      />
    </div>
  );
}
