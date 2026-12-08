'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { CurrencyCode } from '@/lib/types';
import { useSettings } from './SettingsProvider';

interface InvestmentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function InvestmentModal({
  open,
  onClose,
  onSuccess,
}: InvestmentModalProps) {
  const { settings, showToast, triggerRefresh } = useSettings();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [currency, setCurrency] = useState<CurrencyCode>('QAR');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setPhone('');
      setDescription('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setCurrency(settings.defaultCurrency);
      setNotes('');
      setError(null);
    }
  }, [open, settings.defaultCurrency]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numAmount = Number(amount);
    if (!name.trim()) {
      setError('Investment / Person Name is required.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Amount Invested must be greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/investments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_name: name.trim(),
          phone_number: phone.trim() || null,
          description: description.trim() || null,
          original_amount: numAmount,
          currency_code: currency,
          investment_date: date,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Failed to add investment');
        setSaving(false);
        return;
      }

      showToast(`Investment "${name.trim()}" added (${currency})`);
      triggerRefresh();
      onSuccess();
      onClose();
    } catch {
      setError('Network error while saving investment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-lg">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Add Investment</h2>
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
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Investment Name / Person Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Retail Shop Venture"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:border-[#244638] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Currency *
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
                      : 'border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-primary)]'
                  }`}
                >
                  {c === 'QAR' ? 'QAR (ر.ق)' : 'INR (₹)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount Invested ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm tabular-nums focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Date Invested *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Phone Number (Optional)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+974 ..."
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Investment Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm focus:outline-none"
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
              placeholder="Additional notes"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm focus:outline-none"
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
              disabled={saving}
              className="rounded-xl bg-[#14251F] px-5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Add Investment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
