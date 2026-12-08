'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  BarChart3,
  TrendingDown,
  Settings,
  ShieldCheck,
  Calculator,
} from 'lucide-react';
import { LedgerlyLogo } from './LedgerlyLogo';
import { CalculatorModal } from './CalculatorModal';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/people', label: 'People', icon: Users },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/investments', label: 'Investment Loss Tracker', icon: TrendingDown },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [calcOpen, setCalcOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#14251F] text-white border-r border-[#244638]">
        <div className="flex h-16 items-center px-5 border-b border-[#244638]">
          <Link href="/" className="focus:outline-none">
            <LedgerlyLogo variant="light" />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#244638] text-[#A3E6BD]'
                    : 'text-white/75 hover:bg-[#244638]/60 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#244638] space-y-2.5">
          <button
            type="button"
            onClick={() => setCalcOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl bg-[#244638] px-3.5 py-2.5 text-sm font-medium text-[#A3E6BD] hover:bg-[#244638]/80 transition-colors"
          >
            <Calculator className="h-4 w-4 shrink-0" />
            <span>Calculator</span>
          </button>
          <div className="flex items-center gap-3 rounded-xl bg-[#244638]/50 px-3 py-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#A3E6BD]/20 text-[#A3E6BD] font-semibold text-xs">
              PL
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white">
                Personal Account
              </p>
              <p className="flex items-center gap-1 text-[11px] text-[#A3E6BD]/80">
                <ShieldCheck className="h-3 w-3" />
                Local SQLite Vault
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-color)] bg-[#14251F] px-4 md:hidden">
        <Link href="/">
          <LedgerlyLogo variant="light" />
        </Link>
        <button
          type="button"
          onClick={() => setCalcOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#244638] px-2.5 py-1.5 text-xs font-medium text-[#A3E6BD]"
        >
          <Calculator className="h-3.5 w-3.5" />
          Calc
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex h-16 items-center justify-around border-t border-[var(--border-color)] bg-[var(--bg-card)] px-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#14251F] dark:text-[#A3E6BD]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active ? 'text-[#16A36A] dark:text-[#A3E6BD]' : ''
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <CalculatorModal open={calcOpen} onClose={() => setCalcOpen(false)} />
    </div>
  );
}
