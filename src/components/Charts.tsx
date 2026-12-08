'use client';

import React, { useState } from 'react';
import { formatCurrency } from '@/lib/finance';
import type { CurrencyCode } from '@/lib/types';

interface DonutProps {
  totalGiven: number;
  totalReceived: number;
  outstandingBalance: number;
  currency: CurrencyCode;
  locale?: 'en-US' | 'en-IN';
  profitLossPercentage: number | null;
}

export function FinancialDonutChart({
  totalGiven,
  totalReceived,
  outstandingBalance,
  currency,
  locale = 'en-US',
  profitLossPercentage,
}: DonutProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  // Mathematically consistent breakdown:
  // If totalGiven === 0 && totalReceived === 0, show empty ring.
  // Otherwise, show Total Received vs Outstanding Balance (which sum to Total Given when Received <= Given, or Received + 0 when Received >= Given).
  const base = Math.max(totalGiven, totalReceived, 1);
  const receivedPortion = Math.min(totalReceived, totalGiven) || totalReceived;
  const segments = [
    {
      key: 'received',
      label: 'Money Received',
      value: totalReceived,
      pct: totalGiven > 0 ? (receivedPortion / base) * 100 : totalReceived > 0 ? 100 : 0,
      color: '#16A36A',
    },
    {
      key: 'outstanding',
      label: 'Outstanding Balance',
      value: outstandingBalance,
      pct: totalGiven > 0 ? (outstandingBalance / base) * 100 : 0,
      color: '#DC5555',
    },
  ];

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-44 w-44 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="var(--border-color)"
            strokeWidth="18"
          />
          {totalGiven > 0 || totalReceived > 0 ? (
            segments.map((seg) => {
              if (seg.pct <= 0) return null;
              const dashArray = `${(seg.pct / 100) * circumference} ${circumference}`;
              const dashOffset = -((cumulativePct / 100) * circumference);
              cumulativePct += seg.pct;
              const isHovered = hovered === seg.key;
              return (
                <circle
                  key={seg.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? 22 : 18}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-300 cursor-pointer"
                  onMouseEnter={() => setHovered(seg.key)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {hovered
              ? segments.find((s) => s.key === hovered)?.label
              : 'Collection'}
          </span>
          <span
            className={`text-lg font-bold tabular-nums ${
              profitLossPercentage === null
                ? 'text-[var(--text-secondary)]'
                : profitLossPercentage > 0
                ? 'text-[#16A36A]'
                : profitLossPercentage < 0
                ? 'text-[#DC5555]'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {hovered
              ? formatCurrency(
                  segments.find((s) => s.key === hovered)?.value ?? 0,
                  currency,
                  locale
                )
              : profitLossPercentage === null
              ? 'N/A'
              : `${profitLossPercentage > 0 ? '+' : ''}${profitLossPercentage.toFixed(1)}%`}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3">
        <div className="flex items-center justify-between rounded-xl bg-[var(--bg-app)] px-3.5 py-2.5 text-sm">
          <span className="text-[var(--text-secondary)] font-medium">
            Total Given
          </span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(totalGiven, currency, locale)}
          </span>
        </div>
        {segments.map((seg) => (
          <div
            key={seg.key}
            onMouseEnter={() => setHovered(seg.key)}
            onMouseLeave={() => setHovered(null)}
            className="flex items-center justify-between rounded-xl border border-[var(--border-color)] px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--bg-app)] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="font-medium">{seg.label}</span>
            </div>
            <div className="text-right tabular-nums">
              <span className="font-semibold block">
                {formatCurrency(seg.value, currency, locale)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {seg.pct.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface MonthlyBarDatum {
  label: string;
  given: number;
  received: number;
}

export function MonthlyComparisonBarChart({
  data,
  currency,
  locale = 'en-US',
}: {
  data: MonthlyBarDatum[];
  currency: CurrencyCode;
  locale?: 'en-US' | 'en-IN';
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    ...data.flatMap((d) => [d.given, d.received]),
    1
  );

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-[var(--text-secondary)]">
        No monthly data available for {currency}.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#DC5555]" />
            Given
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#16A36A]" />
            Received
          </span>
        </div>
        {activeIdx !== null && data[activeIdx] && (
          <span className="font-medium text-[var(--text-primary)] tabular-nums">
            {data[activeIdx].label}: Given{' '}
            {formatCurrency(data[activeIdx].given, currency, locale)} · Recv{' '}
            {formatCurrency(data[activeIdx].received, currency, locale)}
          </span>
        )}
      </div>

      <div className="flex h-44 items-end gap-2 pt-4 border-b border-[var(--border-color)]">
        {data.map((d, idx) => {
          const givenH = Math.max((d.given / maxVal) * 100, d.given > 0 ? 4 : 0);
          const recvH = Math.max(
            (d.received / maxVal) * 100,
            d.received > 0 ? 4 : 0
          );
          return (
            <div
              key={d.label}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer"
            >
              <div className="w-full flex items-end justify-center gap-1 h-full">
                <div
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#DC5555]/85 group-hover:bg-[#DC5555] transition-all duration-300"
                  style={{ height: `${givenH}%` }}
                />
                <div
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#16A36A]/85 group-hover:bg-[#16A36A] transition-all duration-300"
                  style={{ height: `${recvH}%` }}
                />
              </div>
              <span className="text-[10px] text-[var(--text-secondary)] truncate max-w-full pb-1">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
