'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Person, Transaction, TransactionType } from '@/lib/types';
import { useSettings } from './SettingsProvider';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  defaultType?: TransactionType;
  fixedPerson?: Person | null;
  people?: Person[];
  initialTransaction?: Transaction | null;
}

const EMPTY_PEOPLE: Person[] = [];

export function TransactionModal({
  open,
  onClose,
  onSuccess,
  defaultType = 'GIVEN',
  fixedPerson = null,
  people = EMPTY_PEOPLE,
  initialTransaction = null,
}: TransactionModalProps) {
  const { showToast, triggerRefresh } = useSettings();
  const [personId, setPersonId] = useState('');
  const [txType, setTxType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialTransaction) {
      setPersonId(initialTransaction.person_id);
      setTxType(initialTransaction.transaction_type);
      setAmount(String(initialTransaction.amount));
      setDate(initialTransaction.transaction_date);
      setDescription(initialTransaction.description ?? '');
      setNotes(initialTransaction.notes ?? '');
    } else {
      setPersonId(fixedPerson?.person_id ?? people[0]?.person_id ?? '');
      setTxType(defaultType);
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setDescription('');
      setNotes('');
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTransaction?.transaction_id, fixedPerson?.person_id, defaultType]);

  if (!open) return null;

  const selectedPerson =
    fixedPerson ?? people.find((p) => p.person_id === personId) ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!personId) {
      setError('Please select a person.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!date) {
      setError('Date is required.');
      return;
    }

    setSaving(true);
    try {
      const url = initialTransaction
        ? `/api/transactions/${initialTransaction.transaction_id}`
        : '/api/transactions';
      const method = initialTransaction ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          person_id: personId,
          transaction_type: txType,
          amount: numAmount,
          transaction_date: date,
          description: description.trim() || null,
          notes: notes.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Failed to save transaction');
        setSaving(false);
        return;
      }

      showToast(
        initialTransaction
          ? 'Transaction updated'
          : txType === 'GIVEN'
          ? 'Money Given recorded'
          : 'Money Received recorded'
      );
      triggerRefresh();
      onSuccess();
      onClose();
    } catch {
      setError('Network error while saving transaction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">
            {initialTransaction
              ? 'Edit Transaction'
              : txType === 'GIVEN'
              ? 'Record Money Given'
              : 'Record Money Received'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {!fixedPerson && !initialTransaction && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Person *
              </label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
              >
                {people.length === 0 && (
                  <option value="">No people available — add one first</option>
                )}
                {people.map((p) => (
                  <option key={p.person_id} value={p.person_id}>
                    {p.full_name} ({p.currency_code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Transaction Type
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTxType('GIVEN')}
                className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
                  txType === 'GIVEN'
                    ? 'border-[#DC5555] bg-[#DC5555]/10 text-[#DC5555]'
                    : 'border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-secondary)]'
                }`}
              >
                Money Given
              </button>
              <button
                type="button"
                onClick={() => setTxType('RECEIVED')}
                className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
                  txType === 'RECEIVED'
                    ? 'border-[#16A36A] bg-[#16A36A]/10 text-[#16A36A]'
                    : 'border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-secondary)]'
                }`}
              >
                Money Received
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount ({selectedPerson?.currency_code ?? '—'}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm tabular-nums focus:border-[#244638] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Description / Purpose (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Inventory advance or installment"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
            />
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
              disabled={saving || !personId}
              className="rounded-xl bg-[#14251F] px-5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
