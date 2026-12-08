'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { CurrencyCode, Person } from '@/lib/types';
import { formatCurrency, formatPercentage, toMinorUnits, fromMinorUnits } from '@/lib/finance';
import { useSettings } from './SettingsProvider';

interface InstalmentDraft {
  id: string;
  amount: string;
  date: string;
}

interface PersonModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (person: Person) => void;
  initialPerson?: Person | null;
}

export function PersonModal({
  open,
  onClose,
  onSuccess,
  initialPerson,
}: PersonModalProps) {
  const { settings, showToast, triggerRefresh } = useSettings();
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('QAR');
  const [notes, setNotes] = useState('');

  // Initial Lending Details
  const [amountGiven, setAmountGiven] = useState('');
  const [dateGiven, setDateGiven] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // Repayment Instalment Schedule
  const [instalments, setInstalments] = useState<InstalmentDraft[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationPrompt, setMigrationPrompt] = useState<{
    txCount: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      if (initialPerson) {
        setFullName(initialPerson.full_name);
        setPhoneNumber(initialPerson.phone_number);
        setAddress(initialPerson.address ?? '');
        setCurrency(initialPerson.currency_code);
        setNotes(initialPerson.notes ?? '');
      } else {
        setFullName('');
        setPhoneNumber('');
        setAddress('');
        setCurrency(settings.defaultCurrency);
        setNotes('');
        const today = new Date().toISOString().slice(0, 10);
        setAmountGiven('');
        setDateGiven(today);
        setInstalments([]);
      }
      setError(null);
      setMigrationPrompt(null);
    }
  }, [open, initialPerson, settings.defaultCurrency]);

  const scheduleSummary = useMemo(() => {
    const givenMinor = toMinorUnits(Number(amountGiven) || 0);
    let expectedMinor = 0;
    for (const row of instalments) {
      expectedMinor += toMinorUnits(Number(row.amount) || 0);
    }
    const extraMinor = expectedMinor - givenMinor;
    const expectedPct =
      givenMinor > 0
        ? Number((((expectedMinor - givenMinor) / givenMinor) * 100).toFixed(2))
        : null;
    return {
      given: fromMinorUnits(givenMinor),
      expected: fromMinorUnits(expectedMinor),
      extra: fromMinorUnits(extraMinor),
      expectedPct,
    };
  }, [amountGiven, instalments]);

  if (!open) return null;

  const addInstalmentRow = () => {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + instalments.length + 1);
    setInstalments((prev) => [
      ...prev,
      {
        id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        amount: '',
        date: nextMonth.toISOString().slice(0, 10),
      },
    ]);
  };

  const removeInstalmentRow = (id: string) => {
    setInstalments((prev) => prev.filter((r) => r.id !== id));
  };

  const updateInstalmentRow = (
    id: string,
    field: 'amount' | 'date',
    value: string
  ) => {
    setInstalments((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const submitForm = async (confirmCurrencyMigration = false) => {
    setError(null);
    if (!fullName.trim() || !phoneNumber.trim()) {
      setError('Full Name and Phone Number are required.');
      return;
    }

    if (!initialPerson) {
      const givenNum = Number(amountGiven);
      if (!Number.isFinite(givenNum) || givenNum <= 0) {
        setError('Initial Amount Given must be greater than zero.');
        return;
      }
      if (!dateGiven) {
        setError('Date Given is required.');
        return;
      }
      for (let i = 0; i < instalments.length; i++) {
        const amt = Number(instalments[i].amount);
        if (!Number.isFinite(amt) || amt <= 0) {
          setError(`Instalment #${i + 1} must have an amount greater than 0.`);
          return;
        }
        if (!instalments[i].date) {
          setError(`Instalment #${i + 1} must have a valid date.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const url = initialPerson
        ? `/api/people/${initialPerson.person_id}`
        : '/api/people';
      const method = initialPerson ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone_number: phoneNumber.trim(),
          address: address.trim() || null,
          currency_code: currency,
          notes: notes.trim() || null,
          confirmCurrencyMigration,
        }),
      });

      const data = await res.json();
      if (res.status === 409 && data.error === 'CURRENCY_MIGRATION_REQUIRED') {
        setMigrationPrompt({ txCount: data.transactionCount });
        setSaving(false);
        return;
      }

      if (!res.ok) {
        setError(data.error ?? 'Failed to save person');
        setSaving(false);
        return;
      }

      if (!initialPerson) {
        await fetch('/api/loans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            person_id: data.person.person_id,
            amount_given: Number(amountGiven),
            date_given: dateGiven,
            notes: notes.trim() || null,
            instalments: instalments.map((r) => ({
              scheduled_amount: Number(r.amount),
              scheduled_date: r.date,
            })),
          }),
        });
      }

      showToast(
        initialPerson
          ? 'Person profile updated'
          : `${data.person.full_name} added (${data.person.currency_code})`
      );
      triggerRefresh();
      onSuccess(data.person);
      onClose();
    } catch {
      setError('Network error while saving');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">
            {initialPerson ? 'Edit Person' : 'Add Person'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-[#DC5555]/10 px-3.5 py-2.5 text-sm text-[#DC5555]">
            {error}
          </div>
        )}

        {migrationPrompt ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    Currency Migration Required
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    This account already has{' '}
                    <strong className="text-[var(--text-primary)]">
                      {migrationPrompt.txCount}
                    </strong>{' '}
                    historical transaction(s) in{' '}
                    <strong>{initialPerson?.currency_code}</strong>. Changing
                    to <strong>{currency}</strong> will migrate all existing
                    transaction currency labels to {currency}.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMigrationPrompt(null)}
                className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => submitForm(true)}
                className="rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] disabled:opacity-50"
              >
                {saving ? 'Migrating...' : `Confirm Migration to ${currency}`}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitForm(false);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Tariq Al-Mansoori"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="e.g., +974 5512 3490"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Account Currency *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['QAR', 'INR'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
                      currency === c
                        ? 'border-[#14251F] bg-[#14251F] text-[#A3E6BD]'
                        : 'border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:border-[#244638]'
                    }`}
                  >
                    {c === 'QAR' ? 'QAR (ر.ق)' : 'INR (₹)'}
                  </button>
                ))}
              </div>
            </div>

            {!initialPerson && (
              <>
                {/* 1.1 Initial Lending Details */}
                <div className="space-y-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)]/60 p-3.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Initial Lending Details
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Amount Given ({currency}) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={amountGiven}
                        onChange={(e) => setAmountGiven(e.target.value)}
                        placeholder="10000.00"
                        className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm tabular-nums focus:border-[#244638] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Date Given *
                      </label>
                      <input
                        type="date"
                        required
                        value={dateGiven}
                        onChange={(e) => setDateGiven(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm focus:border-[#244638] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 1.2 Repayment Instalment Schedule */}
                <div className="space-y-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)]/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Repayment Instalment Schedule
                    </p>
                    <button
                      type="button"
                      onClick={addInstalmentRow}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#14251F] px-2.5 py-1.5 text-xs font-medium text-[#A3E6BD] hover:bg-[#244638]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Instalment
                    </button>
                  </div>

                  {instalments.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] py-2">
                      No instalments added yet. Click &ldquo;+ Add Instalment&rdquo; to schedule expected repayments.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-[var(--text-secondary)] px-1">
                        <span className="col-span-5">Amount to Get ({currency})</span>
                        <span className="col-span-5">Date to Get</span>
                        <span className="col-span-2 text-right">Action</span>
                      </div>
                      {instalments.map((row) => (
                        <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={row.amount}
                            onChange={(e) =>
                              updateInstalmentRow(row.id, 'amount', e.target.value)
                            }
                            placeholder="0.00"
                            className="col-span-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#244638] focus:outline-none"
                          />
                          <input
                            type="date"
                            required
                            value={row.date}
                            onChange={(e) =>
                              updateInstalmentRow(row.id, 'date', e.target.value)
                            }
                            className="col-span-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-sm focus:border-[#244638] focus:outline-none"
                          />
                          <div className="col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeInstalmentRow(row.id)}
                              className="rounded-lg p-1.5 text-[#DC5555] hover:bg-[#DC5555]/10"
                              title="Remove"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 1.3 Automatic Instalment Calculations */}
                  {instalments.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-color)] pt-3 text-xs">
                      <div>
                        <span className="text-[var(--text-secondary)]">Original Given:</span>{' '}
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(scheduleSummary.given, currency, settings.numberFormat)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)]">Total Expected:</span>{' '}
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(scheduleSummary.expected, currency, settings.numberFormat)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)]">Extra Expected:</span>{' '}
                        <span
                          className={`font-semibold tabular-nums ${
                            scheduleSummary.extra > 0
                              ? 'text-[#16A36A]'
                              : scheduleSummary.extra < 0
                              ? 'text-[#DC5555]'
                              : ''
                          }`}
                        >
                          {formatCurrency(scheduleSummary.extra, currency, settings.numberFormat)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)]">Expected %:</span>{' '}
                        <span
                          className={`font-semibold tabular-nums ${
                            (scheduleSummary.expectedPct ?? 0) > 0
                              ? 'text-[#16A36A]'
                              : (scheduleSummary.expectedPct ?? 0) < 0
                              ? 'text-[#DC5555]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {formatPercentage(scheduleSummary.expectedPct)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Address (Optional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="City or neighborhood"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm focus:border-[#244638] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Purpose or reference"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm focus:border-[#244638] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#14251F] px-5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : initialPerson
                  ? 'Save Changes'
                  : 'Add Person'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
