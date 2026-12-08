'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowDownLeft,
  AlertTriangle,
  Trash2,
  Calendar,
  Phone,
  X,
} from 'lucide-react';
import type { InvestmentWithDetails } from '@/lib/types';
import {
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';

export default function InvestmentProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { settings, refreshKey, showToast, triggerRefresh } = useSettings();

  const [inv, setInv] = useState<InvestmentWithDetails | null>(null);
  const [loading, setLoading] = useState(true);

  // Record Recovery modal
  const [recOpen, setRecOpen] = useState(false);
  const [recAmount, setRecAmount] = useState('');
  const [recDate, setRecDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [recNotes, setRecNotes] = useState('');
  const [savingRec, setSavingRec] = useState(false);

  // Mark Remaining as Loss modal
  const [lossOpen, setLossOpen] = useState(false);
  const [lossAmount, setLossAmount] = useState('');
  const [lossDate, setLossDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [lossReason, setLossReason] = useState('');
  const [savingLoss, setSavingLoss] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/investments/${params.id}`);
        if (!res.ok) {
          router.push('/investments');
          return;
        }
        const data = await res.json();
        if (!cancelled) setInv(data.investment);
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

  if (loading || !inv) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]" />
      </div>
    );
  }

  const s = inv.summary;

  const handleRecordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Amount must be greater than 0', 'error');
      return;
    }
    setSavingRec(true);
    try {
      const res = await fetch('/api/investments/recoveries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_id: inv.investment_id,
          amount_returned: amt,
          return_date: recDate,
          notes: recNotes.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error ?? 'Failed to record recovery', 'error');
      } else {
        showToast('Recovery recorded');
        setRecOpen(false);
        triggerRefresh();
      }
    } finally {
      setSavingRec(false);
    }
  };

  const handleDeleteRecovery = async (id: string) => {
    if (!confirm('Delete this recovery record?')) return;
    const res = await fetch(`/api/investments/recoveries?id=${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('Recovery deleted');
      triggerRefresh();
    }
  };

  const handleDeclareLoss = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(lossAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Loss amount must be greater than 0', 'error');
      return;
    }
    setSavingLoss(true);
    try {
      const res = await fetch('/api/investments/losses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_id: inv.investment_id,
          amount_declared_lost: amt,
          loss_date: lossDate,
          reason: lossReason.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error ?? 'Failed to declare loss', 'error');
      } else {
        showToast('Loss recognised and recorded');
        setLossOpen(false);
        triggerRefresh();
      }
    } finally {
      setSavingLoss(false);
    }
  };

  const handleDeleteLoss = async (id: string) => {
    if (!confirm('Reverse/correct this declared loss record?')) return;
    const res = await fetch(`/api/investments/losses?id=${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('Loss record reversed');
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/investments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Investment Loss Tracker
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">
              {inv.investment_name}
            </h1>
            <span className="rounded-lg bg-[#14251F] px-2.5 py-0.5 text-xs font-semibold text-[#A3E6BD]">
              {inv.currency_code}
            </span>
            <span className="rounded-full bg-[var(--bg-app)] px-2.5 py-0.5 text-xs font-semibold">
              {inv.status.replace('_', ' ')}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
            <span>ID: {inv.investment_id}</span>
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Invested {formatDate(inv.investment_date, settings.dateFormat)}
            </span>
            {inv.phone_number && (
              <span className="flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {inv.phone_number}
              </span>
            )}
          </div>
          {inv.description && (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {inv.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setRecAmount('');
              setRecDate(new Date().toISOString().slice(0, 10));
              setRecNotes('');
              setRecOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <ArrowDownLeft className="h-4 w-4" />
            Record Amount Returned
          </button>

          {s.outstandingAmount > 0 && (
            <button
              type="button"
              onClick={() => {
                setLossAmount(String(s.outstandingAmount));
                setLossDate(new Date().toISOString().slice(0, 10));
                setLossReason('');
                setLossOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC5555] px-4 py-2 text-sm font-medium text-white hover:bg-[#c44848]"
            >
              <AlertTriangle className="h-4 w-4" />
              Mark Remaining Amount as Loss
            </button>
          )}
        </div>
      </div>

      {/* 6 Individual Financial Summary Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Amount Invested</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {formatCurrency(
              s.totalInvested,
              inv.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Total Returned</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#16A36A]">
            {formatCurrency(
              s.totalReturned,
              inv.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Outstanding Amount
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {formatCurrency(
              s.outstandingAmount,
              inv.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Realised Loss</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#DC5555]">
            {formatCurrency(
              s.realisedLoss,
              inv.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Actual Profit</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-[#16A36A]">
            {formatCurrency(
              s.actualProfit,
              inv.currency_code,
              settings.numberFormat
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Profit / Loss %</p>
          <p
            className={`mt-1.5 text-lg font-bold tabular-nums ${
              (s.profitLossPercentage ?? 0) > 0
                ? 'text-[#16A36A]'
                : (s.profitLossPercentage ?? 0) < 0
                ? 'text-[#DC5555]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {formatPercentage(s.profitLossPercentage)}
          </p>
        </div>
      </div>

      {/* Recovery History */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <h2 className="text-base font-semibold mb-4">
          Recovery History ({inv.recoveries.length})
        </h2>
        {inv.recoveries.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
            No recoveries recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  <th className="pb-3 font-medium">Return Date</th>
                  <th className="pb-3 font-medium">Notes</th>
                  <th className="pb-3 font-medium text-right">Amount Returned</th>
                  <th className="pb-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {inv.recoveries.map((r) => (
                  <tr key={r.recovery_id}>
                    <td className="py-3 tabular-nums">
                      {formatDate(r.return_date, settings.dateFormat)}
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">
                      {r.notes ?? '—'}
                    </td>
                    <td className="py-3 text-right font-semibold tabular-nums text-[#16A36A]">
                      +
                      {formatCurrency(
                        r.amount_returned,
                        inv.currency_code,
                        settings.numberFormat
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteRecovery(r.recovery_id)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[#DC5555]/10 hover:text-[#DC5555]"
                        title="Delete recovery"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Realised Loss History */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <h2 className="text-base font-semibold mb-4">
          Declared Loss History ({inv.losses.length})
        </h2>
        {inv.losses.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
            No realised losses declared for this investment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  <th className="pb-3 font-medium">Loss Date</th>
                  <th className="pb-3 font-medium">Reason</th>
                  <th className="pb-3 font-medium text-right">Declared Loss</th>
                  <th className="pb-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {inv.losses.map((l) => (
                  <tr key={l.loss_id}>
                    <td className="py-3 tabular-nums">
                      {formatDate(l.loss_date, settings.dateFormat)}
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">
                      {l.reason ?? '—'}
                    </td>
                    <td className="py-3 text-right font-semibold tabular-nums text-[#DC5555]">
                      {formatCurrency(
                        l.amount_declared_lost,
                        inv.currency_code,
                        settings.numberFormat
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteLoss(l.loss_id)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[#DC5555]/10 hover:text-[#DC5555]"
                        title="Reverse declared loss"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Amount Returned Modal */}
      {recOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Record Amount Returned</h3>
              <button
                type="button"
                onClick={() => setRecOpen(false)}
                className="rounded-lg p-1 text-[var(--text-secondary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRecordRecovery} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Amount Returned ({inv.currency_code}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Actual Return Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  placeholder="e.g., Partial recovery"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecOpen(false)}
                  className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRec}
                  className="rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD]"
                >
                  {savingRec ? 'Saving...' : 'Save Recovery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mark Remaining Amount as Loss Modal */}
      {lossOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-[#DC5555]">
                Mark Remaining Amount as Loss
              </h3>
              <button
                type="button"
                onClick={() => setLossOpen(false)}
                className="rounded-lg p-1 text-[var(--text-secondary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 rounded-xl bg-[var(--bg-app)] p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Original Amount Invested:
                </span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(
                    s.totalInvested,
                    inv.currency_code,
                    settings.numberFormat
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Total Amount Returned:
                </span>
                <span className="font-semibold tabular-nums text-[#16A36A]">
                  {formatCurrency(
                    s.totalReturned,
                    inv.currency_code,
                    settings.numberFormat
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Current Outstanding Amount:
                </span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(
                    s.outstandingAmount,
                    inv.currency_code,
                    settings.numberFormat
                  )}
                </span>
              </div>
            </div>

            <form onSubmit={handleDeclareLoss} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Amount to Declare as Loss *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={s.outstandingAmount}
                    required
                    value={lossAmount}
                    onChange={(e) => setLossAmount(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Date Loss Recognised *
                  </label>
                  <input
                    type="date"
                    required
                    value={lossDate}
                    onChange={(e) => setLossDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Reason for Loss (Optional)
                </label>
                <input
                  type="text"
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                  placeholder="e.g., Venture closed / unrecoverable"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLossOpen(false)}
                  className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLoss}
                  className="rounded-xl bg-[#DC5555] px-4 py-2 text-sm font-medium text-white"
                >
                  {savingLoss ? 'Confirming...' : 'Confirm Realised Loss'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
