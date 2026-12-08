'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Phone,
  Edit2,
  Archive,
  RotateCcw,
  Users,
} from 'lucide-react';
import type { Person, PersonWithSummary } from '@/lib/types';
import { formatCurrency, formatPercentage } from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';
import { PersonModal } from '@/components/PersonModal';

type FilterOption = 'ALL' | 'QAR' | 'INR' | 'OUTSTANDING' | 'SETTLED';
type SortOption =
  | 'NAME_ASC'
  | 'GIVEN_DESC'
  | 'RECEIVED_DESC'
  | 'OUTSTANDING_DESC'
  | 'PROFIT_DESC'
  | 'PROFIT_ASC';

export default function PeoplePage() {
  const { settings, refreshKey, showToast, triggerRefresh } = useSettings();
  const [people, setPeople] = useState<PersonWithSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterOption>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('NAME_ASC');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/people?includeArchived=${showArchived ? 'true' : 'false'}`
        );
        const data = await res.json();
        if (!cancelled) setPeople(data.people ?? []);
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
  }, [refreshKey, showArchived]);

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = people.filter((p) => {
      if (
        q &&
        !p.full_name.toLowerCase().includes(q) &&
        !p.phone_number.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filter === 'QAR' && p.currency_code !== 'QAR') return false;
      if (filter === 'INR' && p.currency_code !== 'INR') return false;
      if (filter === 'OUTSTANDING' && p.summary.outstandingBalance <= 0)
        return false;
      if (
        filter === 'SETTLED' &&
        !(p.summary.totalGiven > 0 && p.summary.outstandingBalance === 0)
      )
        return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'GIVEN_DESC':
          return b.summary.totalGiven - a.summary.totalGiven;
        case 'RECEIVED_DESC':
          return b.summary.totalReceived - a.summary.totalReceived;
        case 'OUTSTANDING_DESC':
          return b.summary.outstandingBalance - a.summary.outstandingBalance;
        case 'PROFIT_DESC':
          return (
            (b.summary.profitLossPercentage ?? -999999) -
            (a.summary.profitLossPercentage ?? -999999)
          );
        case 'PROFIT_ASC':
          return (
            (a.summary.profitLossPercentage ?? 999999) -
            (b.summary.profitLossPercentage ?? 999999)
          );
        default:
          return a.full_name.localeCompare(b.full_name);
      }
    });

    return list;
  }, [people, search, filter, sortBy]);

  const toggleArchive = async (
    e: React.MouseEvent,
    person: PersonWithSummary
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const newStatus = person.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    const res = await fetch(`/api/people/${person.person_id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      showToast(
        newStatus === 'ARCHIVED'
          ? `${person.full_name} archived`
          : `${person.full_name} restored`
      );
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">People</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage individual lending accounts in QAR and INR
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingPerson(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2.5 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638] transition-colors self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Person
        </button>
      </div>

      {/* Search, Filter & Sort Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or phone number..."
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] pl-10 pr-3.5 py-2 text-sm focus:border-[#244638] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL', 'All'],
              ['QAR', 'QAR'],
              ['INR', 'INR'],
              ['OUTSTANDING', 'Outstanding'],
              ['SETTLED', 'Settled'],
            ] as [FilterOption, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === val
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-2.5 py-1.5 text-xs font-medium focus:outline-none"
          >
            <option value="NAME_ASC">Sort: A–Z</option>
            <option value="GIVEN_DESC">Highest Given</option>
            <option value="RECEIVED_DESC">Highest Received</option>
            <option value="OUTSTANDING_DESC">Highest Outstanding</option>
            <option value="PROFIT_DESC">Highest Profit %</option>
            <option value="PROFIT_ASC">Lowest Profit %</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded accent-[#14251F]"
            />
            Archived
          </label>
        </div>
      </div>

      {/* People Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]"
            />
          ))}
        </div>
      ) : filteredPeople.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] py-16 px-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#14251F]/10 text-[#14251F] dark:bg-[#A3E6BD]/10 dark:text-[#A3E6BD] mb-3">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold">No people added yet.</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-sm">
            Start by adding your first lending record.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingPerson(null);
              setModalOpen(true);
            }}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-4 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <Plus className="h-4 w-4" />
            Add Person
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredPeople.map((p) => {
            const pct = p.summary.profitLossPercentage;
            return (
              <Link
                key={p.person_id}
                href={`/people/${p.person_id}`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 transition-all hover:border-[#244638]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-base font-semibold group-hover:text-[#16A36A] transition-colors">
                          {p.full_name}
                        </h3>
                        {p.status === 'ARCHIVED' && (
                          <span className="rounded bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <Phone className="h-3 w-3" />
                        {p.phone_number}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-lg bg-[#14251F] px-2 py-0.5 text-[11px] font-semibold text-[#A3E6BD]">
                        {p.currency_code}
                      </span>
                      <button
                        type="button"
                        title="Edit person"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditingPerson(p);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={
                          p.status === 'ACTIVE'
                            ? 'Archive person'
                            : 'Restore person'
                        }
                        onClick={(e) => toggleArchive(e, p)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                      >
                        {p.status === 'ACTIVE' ? (
                          <Archive className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border-color)] pt-3 text-xs">
                    <div>
                      <p className="text-[var(--text-secondary)]">Given</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatCurrency(
                          p.summary.totalGiven,
                          p.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Received</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-[#16A36A]">
                        {formatCurrency(
                          p.summary.totalReceived,
                          p.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Outstanding</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatCurrency(
                          p.summary.outstandingBalance,
                          p.currency_code,
                          settings.numberFormat
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-color)] pt-3">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {p.transactionCount} transaction
                    {p.transactionCount === 1 ? '' : 's'}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      pct === null || pct === 0
                        ? 'bg-[var(--bg-app)] text-[var(--text-secondary)]'
                        : pct > 0
                        ? 'bg-[#16A36A]/15 text-[#16A36A]'
                        : 'bg-[#DC5555]/15 text-[#DC5555]'
                    }`}
                  >
                    {formatPercentage(pct)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <PersonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {}}
        initialPerson={editingPerson}
      />
    </div>
  );
}
