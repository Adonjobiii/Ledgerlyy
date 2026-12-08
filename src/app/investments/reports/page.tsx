'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { ArrowLeft, FileDown, FileSpreadsheet } from 'lucide-react';
import type { CurrencyCode, InvestmentWithDetails } from '@/lib/types';
import {
  formatCurrency,
  formatDate,
  formatPercentage,
  toMinorUnits,
  fromMinorUnits,
} from '@/lib/finance';
import { useSettings } from '@/components/SettingsProvider';

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export default function InvestmentReportsPage() {
  const { settings, refreshKey, showToast } = useSettings();
  const [investments, setInvestments] = useState<InvestmentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'ALL'>(
    'ALL'
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/investments');
        const data = await res.json();
        if (!cancelled) setInvestments(data.investments ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>();
    for (const inv of investments) {
      yrs.add(Number(inv.investment_date.slice(0, 4)));
      for (const r of inv.recoveries) yrs.add(Number(r.return_date.slice(0, 4)));
      for (const l of inv.losses) yrs.add(Number(l.loss_date.slice(0, 4)));
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [investments]);

  const currenciesToShow: CurrencyCode[] =
    currencyFilter === 'ALL' ? ['QAR', 'INR'] : [currencyFilter];

  const periodEndStr = useMemo(() => {
    if (selectedYear === 'ALL') return '9999-12-31';
    if (selectedMonth === 'ALL') return `${selectedYear}-12-31`;
    const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
    return `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(
      lastDay
    ).padStart(2, '0')}`;
  }, [selectedYear, selectedMonth]);

  const inPeriod = (dateStr: string) => {
    const y = Number(dateStr.slice(0, 4));
    const m = Number(dateStr.slice(5, 7));
    return (
      (selectedYear === 'ALL' || y === selectedYear) &&
      (selectedMonth === 'ALL' || m === selectedMonth)
    );
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFillColor(20, 37, 31);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(163, 230, 189);
    doc.setFontSize(18);
    doc.text('Ledgerly · Investment Loss Tracker', 14, 14);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text('Independent Investment, Recovery & Realised Loss Statement', 14, 21);

    const rows = investments
      .filter(
        (i) => currencyFilter === 'ALL' || i.currency_code === currencyFilter
      )
      .map((i) => [
        formatDate(i.investment_date, settings.dateFormat),
        i.investment_name,
        i.currency_code,
        formatCurrency(
          i.summary.totalInvested,
          i.currency_code,
          settings.numberFormat
        ),
        formatCurrency(
          i.summary.totalReturned,
          i.currency_code,
          settings.numberFormat
        ),
        formatCurrency(
          i.summary.outstandingAmount,
          i.currency_code,
          settings.numberFormat
        ),
        formatCurrency(
          i.summary.realisedLoss,
          i.currency_code,
          settings.numberFormat
        ),
        i.status.replace('_', ' '),
      ]);

    autoTable(doc, {
      startY: 36,
      head: [
        [
          'Date',
          'Investment',
          'Curr',
          'Invested',
          'Returned',
          'Outstanding',
          'Realised Loss',
          'Status',
        ],
      ],
      body: rows,
      headStyles: { fillColor: [20, 37, 31], textColor: [163, 230, 189] },
      styles: { fontSize: 8 },
    });

    doc.save(
      `ledgerly-investments-${new Date().toISOString().slice(0, 10)}.pdf`
    );
    showToast('Investment PDF report downloaded');
  };

  const handleExportExcel = () => {
    const data = investments
      .filter(
        (i) => currencyFilter === 'ALL' || i.currency_code === currencyFilter
      )
      .map((i) => ({
        Date: formatDate(i.investment_date, settings.dateFormat),
        Name: i.investment_name,
        Currency: i.currency_code,
        Invested: i.summary.totalInvested,
        Returned: i.summary.totalReturned,
        Outstanding: i.summary.outstandingAmount,
        RealisedLoss: i.summary.realisedLoss,
        ActualProfit: i.summary.actualProfit,
        Status: i.status,
      }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Investments');
    XLSX.writeFile(
      wb,
      `ledgerly-investments-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    showToast('Investment Excel report downloaded');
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

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Investment Reports
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Monthly, yearly, and all-time investment &amp; loss statements
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-app)]"
          >
            <FileDown className="h-4 w-4 text-[#DC5555]" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14251F] px-3.5 py-2 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
        <select
          value={selectedYear}
          onChange={(e) =>
            setSelectedYear(
              e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
            )
          }
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm font-medium focus:outline-none"
        >
          <option value="ALL">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={selectedMonth}
          onChange={(e) =>
            setSelectedMonth(
              e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
            )
          }
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-sm font-medium focus:outline-none"
        >
          <option value="ALL">All Months</option>
          {MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-1">
          {(['ALL', 'QAR', 'INR'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurrencyFilter(c)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                currencyFilter === c
                  ? 'bg-[#14251F] text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {c === 'ALL' ? 'All Currencies' : c}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]" />
      ) : (
        currenciesToShow.map((curr) => {
          const currInvs = investments.filter((i) => i.currency_code === curr);

          let pInvMinor = 0;
          let pRetMinor = 0;
          let pLossMinor = 0;
          let cumInvMinor = 0;
          let cumRetMinor = 0;
          let cumLossMinor = 0;

          for (const inv of currInvs) {
            if (inPeriod(inv.investment_date)) {
              pInvMinor += toMinorUnits(inv.original_amount);
            }
            if (inv.investment_date <= periodEndStr) {
              cumInvMinor += toMinorUnits(inv.original_amount);
            }
            for (const r of inv.recoveries) {
              if (inPeriod(r.return_date))
                pRetMinor += toMinorUnits(r.amount_returned);
              if (r.return_date <= periodEndStr)
                cumRetMinor += toMinorUnits(r.amount_returned);
            }
            for (const l of inv.losses) {
              if (inPeriod(l.loss_date))
                pLossMinor += toMinorUnits(l.amount_declared_lost);
              if (l.loss_date <= periodEndStr)
                cumLossMinor += toMinorUnits(l.amount_declared_lost);
            }
          }

          const outstandingEnd = fromMinorUnits(
            Math.max(cumInvMinor - cumRetMinor - cumLossMinor, 0)
          );
          const netResult = fromMinorUnits(pRetMinor + pLossMinor - pInvMinor);
          const pct =
            pInvMinor > 0
              ? Number((((pRetMinor - pInvMinor) / pInvMinor) * 100).toFixed(2))
              : null;

          return (
            <div key={curr} className="space-y-3">
              <h2 className="text-lg font-semibold">
                {curr === 'QAR'
                  ? 'QAR – Investment Statement'
                  : 'INR – Investment Statement'}
              </h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Invested (Period)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatCurrency(
                      fromMinorUnits(pInvMinor),
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Returned (Period)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#16A36A]">
                    {formatCurrency(
                      fromMinorUnits(pRetMinor),
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Realised Loss (Period)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#DC5555]">
                    {formatCurrency(
                      fromMinorUnits(pLossMinor),
                      curr,
                      settings.numberFormat
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Outstanding (Period End)
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatCurrency(outstandingEnd, curr, settings.numberFormat)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Net Financial Result
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold tabular-nums ${
                      netResult > 0
                        ? 'text-[#16A36A]'
                        : netResult < 0
                        ? 'text-[#DC5555]'
                        : ''
                    }`}
                  >
                    {formatCurrency(netResult, curr, settings.numberFormat)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Profit / Loss %
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold tabular-nums ${
                      (pct ?? 0) > 0
                        ? 'text-[#16A36A]'
                        : (pct ?? 0) < 0
                        ? 'text-[#DC5555]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {formatPercentage(pct)}
                  </p>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
