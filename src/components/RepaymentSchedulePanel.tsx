'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  InstalmentWithPayments,
  LoanWithDetails,
} from '@/lib/types';
import {
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/lib/finance';
import { useSettings } from './SettingsProvider';

interface RepaymentSchedulePanelProps {
  loans: LoanWithDetails[];
  currency: CurrencyCode;
  onRefresh: () => void;
}

export function RepaymentSchedulePanel({
  loans,
  currency,
  onRefresh,
}: RepaymentSchedulePanelProps) {
  const { settings, showToast, triggerRefresh } = useSettings();
  const [selectedLoanIdx, setSelectedLoanIdx] = useState(0);
  const [expandedInstId, setExpandedInstId] = useState<string | null>(null);

  // Payment modal state
  const [payingInst, setPayingInst] = useState<InstalmentWithPayments | null>(
    null
  );
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [payNotes, setPayNotes] = useState('');
  const [savingPay, setSavingPay] = useState(false);
  const [excessConfirm, setExcessConfirm] = useState<string | null>(null);

  if (loans.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center">
        <p className="text-sm font-medium">No instalment schedules yet.</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Loans created with an instalment schedule will appear here.
        </p>
      </div>
    );
  }

  const activeLoan = loans[Math.min(selectedLoanIdx, loans.length - 1)];
  const s = activeLoan.summary;

  const openPaymentForm = (inst: InstalmentWithPayments) => {
    setPayingInst(inst);
    setPayAmount(
      inst.remainingAmount > 0 ? String(inst.remainingAmount) : ''
    );
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNotes('');
    setExcessConfirm(null);
  };

  const submitPayment = async (confirmExcess = false) => {
    if (!payingInst) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Amount must be greater than 0', 'error');
      return;
    }

    setSavingPay(true);
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instalment_id: payingInst.instalment_id,
          amount_received: amt,
          payment_date: payDate,
          notes: payNotes.trim() || null,
          confirmExcess,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.error === 'EXCESS_PAYMENT_REQUIRED') {
        setExcessConfirm(data.message);
        setSavingPay(false);
        return;
      }
      if (!res.ok) {
        showToast(data.error ?? 'Failed to record payment', 'error');
        setSavingPay(false);
        return;
      }

      showToast('Payment recorded');
      setPayingInst(null);
      triggerRefresh();
      onRefresh();
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!confirm('Reverse/delete this payment record?')) return;
    const res = await fetch(`/api/payments/${paymentId}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Payment reversed');
      triggerRefresh();
      onRefresh();
    } else {
      showToast('Failed to reverse payment', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Loan Tabs if multiple loans */}
      {loans.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {loans.map((loan, idx) => (
            <button
              key={loan.loan_id}
              type="button"
              onClick={() => setSelectedLoanIdx(idx)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                idx === selectedLoanIdx
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              Loan #{idx + 1} ·{' '}
              {formatCurrency(
                loan.amount_given,
                currency,
                settings.numberFormat
              )}{' '}
              ({formatDate(loan.date_given, settings.dateFormat)})
            </button>
          ))}
        </div>
      )}

      {/* Instalment Cards */}
      <div className="space-y-3">
        {activeLoan.instalments.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 text-center text-sm text-[var(--text-secondary)]">
            No instalments scheduled for this loan.
          </div>
        ) : (
          activeLoan.instalments.map((inst) => {
            const isExpanded = expandedInstId === inst.instalment_id;
            const sliderOn = inst.status === 'RECEIVED';
            const statusColor =
              inst.status === 'RECEIVED'
                ? 'bg-[#16A36A]/15 text-[#16A36A]'
                : inst.status === 'PARTIALLY_RECEIVED'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-[#DC5555]/15 text-[#DC5555]';

            return (
              <div
                key={inst.instalment_id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 sm:p-5 transition-all"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        Instalment{' '}
                        {String(inst.instalment_number).padStart(2, '0')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusColor}`}
                      >
                        {inst.status === 'RECEIVED' && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {inst.status === 'PARTIALLY_RECEIVED' && (
                          <Clock className="h-3 w-3" />
                        )}
                        {inst.status.replace('_', ' ')}
                      </span>
                      {inst.isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DC5555] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <AlertCircle className="h-3 w-3" />
                          OVERDUE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Due: {formatDate(inst.scheduled_date, settings.dateFormat)}
                    </p>
                  </div>

                  {/* Amounts */}
                  <div className="grid grid-cols-3 gap-4 text-xs sm:text-right">
                    <div>
                      <p className="text-[var(--text-secondary)]">Scheduled</p>
                      <p className="font-semibold tabular-nums mt-0.5">
                        {formatCurrency(
                          inst.scheduled_amount,
                          currency,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Received</p>
                      <p className="font-semibold tabular-nums text-[#16A36A] mt-0.5">
                        {formatCurrency(
                          inst.amountReceived,
                          currency,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Remaining</p>
                      <p className="font-semibold tabular-nums mt-0.5">
                        {formatCurrency(
                          inst.remainingAmount,
                          currency,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Slider & Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-t-0 border-[var(--border-color)] pt-3 sm:pt-0">
                    {/* Individual Payment Status Slider */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sliderOn}
                      onClick={() => openPaymentForm(inst)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                        sliderOn
                          ? 'bg-[#16A36A]'
                          : inst.status === 'PARTIALLY_RECEIVED'
                          ? 'bg-amber-500'
                          : 'bg-gray-300 dark:bg-gray-600'
                      }`}
                      title="Record payment"
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                          sliderOn ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => openPaymentForm(inst)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#14251F] px-3 py-1.5 text-xs font-medium text-[#A3E6BD] hover:bg-[#244638]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Record Payment
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedInstId(
                          isExpanded ? null : inst.instalment_id
                        )
                      }
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)]"
                      title="Payment History"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expandable Payment History */}
                {isExpanded && (
                  <div className="mt-4 border-t border-[var(--border-color)] pt-3">
                    <p className="text-xs font-semibold mb-2">
                      Payment History ({inst.payments.length})
                    </p>
                    {inst.payments.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        No payments recorded for this instalment yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {inst.payments.map((py) => (
                          <div
                            key={py.payment_id}
                            className="flex items-center justify-between rounded-xl bg-[var(--bg-app)] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-medium tabular-nums">
                                {formatDate(
                                  py.payment_date,
                                  settings.dateFormat
                                )}
                              </span>
                              {py.notes && (
                                <span className="ml-2 text-[var(--text-secondary)]">
                                  · {py.notes}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold tabular-nums text-[#16A36A]">
                                +
                                {formatCurrency(
                                  py.amount_received,
                                  currency,
                                  settings.numberFormat
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeletePayment(py.payment_id)
                                }
                                className="text-[var(--text-secondary)] hover:text-[#DC5555]"
                                title="Reverse payment"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* 6. Instalment Schedule Financial Summary (7 cards) */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
        <h3 className="text-sm font-semibold mb-4">
          Instalment Schedule Summary
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 text-xs">
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Amount Given</p>
            <p className="mt-1 text-sm font-bold tabular-nums">
              {formatCurrency(s.totalGiven, currency, settings.numberFormat)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Total Scheduled</p>
            <p className="mt-1 text-sm font-bold tabular-nums">
              {formatCurrency(
                s.totalScheduled,
                currency,
                settings.numberFormat
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Actually Received</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-[#16A36A]">
              {formatCurrency(s.totalReceived, currency, settings.numberFormat)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Remaining</p>
            <p className="mt-1 text-sm font-bold tabular-nums">
              {formatCurrency(
                s.remainingScheduled,
                currency,
                settings.numberFormat
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Extra Expected</p>
            <p className="mt-1 text-sm font-bold tabular-nums">
              {formatCurrency(s.extraExpected, currency, settings.numberFormat)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Actual Profit/Loss</p>
            <p
              className={`mt-1 text-sm font-bold tabular-nums ${
                s.actualProfitLossAmount > 0
                  ? 'text-[#16A36A]'
                  : s.actualProfitLossAmount < 0
                  ? 'text-[#DC5555]'
                  : ''
              }`}
            >
              {formatCurrency(
                s.actualProfitLossAmount,
                currency,
                settings.numberFormat
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-app)] p-3">
            <p className="text-[var(--text-secondary)]">Actual %</p>
            <p
              className={`mt-1 text-sm font-bold tabular-nums ${
                (s.actualProfitLossPercentage ?? 0) > 0
                  ? 'text-[#16A36A]'
                  : (s.actualProfitLossPercentage ?? 0) < 0
                  ? 'text-[#DC5555]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {formatPercentage(s.actualProfitLossPercentage)}
            </p>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payingInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">
                Record Payment · Instalment{' '}
                {String(payingInst.instalment_number).padStart(2, '0')}
              </h3>
              <button
                type="button"
                onClick={() => setPayingInst(null)}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-app)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {excessConfirm ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm">
                  {excessConfirm}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setExcessConfirm(null)}
                    className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={savingPay}
                    onClick={() => submitPayment(true)}
                    className="rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD]"
                  >
                    Confirm Excess Payment
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitPayment(false);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Amount Received ({currency}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Date Received *
                    </label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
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
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="e.g., Partial cash payment"
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayingInst(null)}
                    className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPay}
                    className="rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD]"
                  >
                    {savingPay ? 'Saving...' : 'Confirm Payment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
