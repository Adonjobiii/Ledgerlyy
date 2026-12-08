'use client';

import React, { useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import type { AppSettings, CurrencyCode } from '@/lib/types';
import { useSettings } from '@/components/SettingsProvider';

export default function SettingsPage() {
  const { settings, updateSettings, showToast, triggerRefresh } = useSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleBackup = async () => {
    try {
      const res = await fetch('/api/data');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ledgerly-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup downloaded');
    } catch {
      showToast('Failed to export backup', 'error');
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', backup }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error ?? 'Invalid backup file', 'error');
      } else {
        showToast('Backup restored successfully');
        triggerRefresh();
      }
    } catch {
      showToast('Failed to parse backup file', 'error');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearSample = async () => {
    if (!confirm('Remove all sample demonstration records? Your own records will be kept.'))
      return;
    setBusy(true);
    try {
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_sample' }),
      });
      if (res.ok) {
        showToast('Sample data cleared');
        triggerRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetAll = async () => {
    if (
      !confirm(
        'WARNING: This will permanently delete ALL people and transactions. Continue?'
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_all' }),
      });
      if (res.ok) {
        showToast('Application reset complete');
        triggerRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Customize your Ledgerly experience and manage your local database
        </p>
      </div>

      {/* Application Preferences */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-5">
        <h2 className="text-base font-semibold">Application Preferences</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Switch between Light and Dark appearance
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-1">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                settings.theme === 'light'
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                settings.theme === 'dark'
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-color)] pt-4">
          <div>
            <p className="text-sm font-medium">Date Format</p>
            <p className="text-xs text-[var(--text-secondary)]">
              How dates are displayed across tables and reports
            </p>
          </div>
          <select
            value={settings.dateFormat}
            onChange={(e) =>
              updateSettings({
                dateFormat: e.target.value as AppSettings['dateFormat'],
              })
            }
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
          >
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          </select>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-color)] pt-4">
          <div>
            <p className="text-sm font-medium">Number Format</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Digit grouping style for financial amounts
            </p>
          </div>
          <select
            value={settings.numberFormat}
            onChange={(e) =>
              updateSettings({
                numberFormat: e.target.value as AppSettings['numberFormat'],
              })
            }
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm focus:outline-none"
          >
            <option value="en-US">International (1,000,000.00)</option>
            <option value="en-IN">Indian (10,00,000.00)</option>
          </select>
        </div>
      </div>

      {/* Currency Preferences */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold">Currency Preferences</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Currency is assigned individually to each person. Changing the
            default below only pre-selects the currency for newly added people
            and never alters existing accounts.
          </p>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Default New-Person Currency</span>
          <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-1">
            {(['QAR', 'INR'] as CurrencyCode[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateSettings({ defaultCurrency: c })}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                  settings.defaultCurrency === c
                    ? 'bg-[#14251F] text-[#A3E6BD]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-color)] pt-4">
          <div>
            <p className="text-sm font-medium">QAR to INR Exchange Rate</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Used to display INR equivalents on QAR person profiles (1 QAR = ? INR)
            </p>
          </div>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Enter rate"
            value={settings.qarToInrRate ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                updateSettings({ qarToInrRate: null });
                return;
              }
              const val = Number(raw);
              if (Number.isFinite(val) && val > 0) {
                updateSettings({ qarToInrRate: val });
              }
            }}
            className="w-32 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2 text-sm text-right tabular-nums focus:outline-none"
          />
        </div>
      </div>

      {/* Data Management */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <h2 className="text-base font-semibold">Data Management</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleBackup}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-4 py-2.5 text-sm font-medium hover:border-[#244638]"
          >
            <Download className="h-4 w-4 text-[#16A36A]" />
            Backup All Data (JSON)
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-4 py-2.5 text-sm font-medium hover:border-[#244638]"
          >
            <Upload className="h-4 w-4 text-[#244638] dark:text-[#A3E6BD]" />
            Restore Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestore}
            className="hidden"
          />

          <button
            type="button"
            disabled={busy}
            onClick={handleClearSample}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-4 py-2.5 text-sm font-medium hover:border-[#244638]"
          >
            <RotateCcw className="h-4 w-4 text-[var(--text-secondary)]" />
            Clear Sample Data
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleResetAll}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DC5555]/40 bg-[#DC5555]/10 px-4 py-2.5 text-sm font-medium text-[#DC5555] hover:bg-[#DC5555]/20"
          >
            <Trash2 className="h-4 w-4" />
            Reset Application
          </button>
        </div>
      </div>
    </div>
  );
}
