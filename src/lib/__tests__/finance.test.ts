import { describe, it, expect } from 'vitest';
import {
  calculateAccountSummary,
  calculatePeriodSummary,
  formatCurrency,
  formatPercentage,
} from '../finance';

describe('Financial Calculation Engine', () => {
  it('calculates partial repayment correctly', () => {
    const summary = calculateAccountSummary([
      { transaction_type: 'GIVEN', amount: 10000 },
      { transaction_type: 'RECEIVED', amount: 8000 },
    ]);
    expect(summary.totalGiven).toBe(10000);
    expect(summary.totalReceived).toBe(8000);
    expect(summary.outstandingBalance).toBe(2000);
    expect(summary.profitAmount).toBe(0);
    expect(summary.profitLossAmount).toBe(-2000);
    expect(summary.profitLossPercentage).toBe(-20);
  });

  it('calculates full repayment correctly', () => {
    const summary = calculateAccountSummary([
      { transaction_type: 'GIVEN', amount: 10000 },
      { transaction_type: 'RECEIVED', amount: 10000 },
    ]);
    expect(summary.outstandingBalance).toBe(0);
    expect(summary.profitAmount).toBe(0);
    expect(summary.profitLossAmount).toBe(0);
    expect(summary.profitLossPercentage).toBe(0);
  });

  it('calculates profit when received exceeds given', () => {
    const summary = calculateAccountSummary([
      { transaction_type: 'GIVEN', amount: 10000 },
      { transaction_type: 'RECEIVED', amount: 12000 },
    ]);
    expect(summary.outstandingBalance).toBe(0);
    expect(summary.profitAmount).toBe(2000);
    expect(summary.profitLossAmount).toBe(2000);
    expect(summary.profitLossPercentage).toBe(20);
  });

  it('handles zero values safely', () => {
    const summary = calculateAccountSummary([]);
    expect(summary.totalGiven).toBe(0);
    expect(summary.totalReceived).toBe(0);
    expect(summary.outstandingBalance).toBe(0);
    expect(summary.profitLossPercentage).toBe(0);
  });

  it('calculates period summary and cumulative outstanding separately', () => {
    const txs = [
      { transaction_type: 'GIVEN' as const, amount: 10000, transaction_date: '2026-01-10' },
      { transaction_type: 'RECEIVED' as const, amount: 4000, transaction_date: '2026-02-15' },
      { transaction_type: 'RECEIVED' as const, amount: 6000, transaction_date: '2026-03-01' },
    ];

    // February: 0 given, 4000 received -> percentage N/A, cumulative outstanding = 6000
    const feb = calculatePeriodSummary(txs, 2026, 2);
    expect(feb.periodGiven).toBe(0);
    expect(feb.periodReceived).toBe(4000);
    expect(feb.netCashFlow).toBe(4000);
    expect(feb.periodProfitLossPercentage).toBeNull();
    expect(feb.outstandingAsOfPeriodEnd).toBe(6000);

    // January: 10000 given, 0 received -> -100%, cumulative outstanding = 10000
    const jan = calculatePeriodSummary(txs, 2026, 1);
    expect(jan.periodProfitLossPercentage).toBe(-100);
    expect(jan.outstandingAsOfPeriodEnd).toBe(10000);
  });

  it('formats QAR and INR currencies and percentages', () => {
    expect(formatCurrency(1250.5, 'QAR')).toBe('QAR 1,250.50');
    expect(formatCurrency(1250.5, 'INR')).toBe('₹1,250.50');
    expect(formatPercentage(20)).toBe('+20.00%');
    expect(formatPercentage(-20)).toBe('-20.00%');
    expect(formatPercentage(null)).toBe('N/A');
  });
});
