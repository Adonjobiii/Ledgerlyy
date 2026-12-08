import type {
  CurrencyCode,
  FinancialSummary,
  PeriodReportSummary,
  Transaction,
} from './types';

export function toMinorUnits(amount: number): number {
  return Math.round(Number(amount) * 100);
}

export function fromMinorUnits(minor: number): number {
  return Math.round(minor) / 100;
}

export function calculateAccountSummary(
  transactions: Pick<Transaction, 'transaction_type' | 'amount'>[]
): FinancialSummary {
  let givenMinor = 0;
  let receivedMinor = 0;

  for (const tx of transactions) {
    const amt = toMinorUnits(tx.amount);
    if (tx.transaction_type === 'GIVEN') {
      givenMinor += amt;
    } else if (tx.transaction_type === 'RECEIVED') {
      receivedMinor += amt;
    }
  }

  const outstandingMinor = Math.max(givenMinor - receivedMinor, 0);
  const profitMinor = Math.max(receivedMinor - givenMinor, 0);
  const profitLossMinor = receivedMinor - givenMinor;

  let profitLossPercentage: number | null = 0;
  if (givenMinor === 0) {
    profitLossPercentage = receivedMinor === 0 ? 0 : null;
  } else {
    profitLossPercentage = Number(
      (((receivedMinor - givenMinor) / givenMinor) * 100).toFixed(2)
    );
  }

  return {
    totalGiven: fromMinorUnits(givenMinor),
    totalReceived: fromMinorUnits(receivedMinor),
    outstandingBalance: fromMinorUnits(outstandingMinor),
    profitAmount: fromMinorUnits(profitMinor),
    profitLossAmount: fromMinorUnits(profitLossMinor),
    profitLossPercentage,
  };
}

export function calculatePeriodSummary(
  allTransactions: Pick<
    Transaction,
    'transaction_type' | 'amount' | 'transaction_date'
  >[],
  year: number | 'ALL',
  month: number | 'ALL' // 1-12 or 'ALL'
): PeriodReportSummary {
  let periodGivenMinor = 0;
  let periodReceivedMinor = 0;
  let lendingCount = 0;
  let repaymentCount = 0;

  let cumulativeGivenMinor = 0;
  let cumulativeReceivedMinor = 0;

  // Determine period end date string YYYY-MM-DD for cumulative outstanding
  let periodEndStr = '9999-12-31';
  if (year !== 'ALL') {
    if (month !== 'ALL') {
      const lastDay = new Date(year, month, 0).getDate();
      const mm = String(month).padStart(2, '0');
      const dd = String(lastDay).padStart(2, '0');
      periodEndStr = `${year}-${mm}-${dd}`;
    } else {
      periodEndStr = `${year}-12-31`;
    }
  }

  for (const tx of allTransactions) {
    const dateStr = tx.transaction_date;
    const txYear = Number(dateStr.slice(0, 4));
    const txMonth = Number(dateStr.slice(5, 7));
    const amt = toMinorUnits(tx.amount);

    const inPeriod =
      (year === 'ALL' || txYear === year) &&
      (month === 'ALL' || txMonth === month);

    if (inPeriod) {
      if (tx.transaction_type === 'GIVEN') {
        periodGivenMinor += amt;
        lendingCount += 1;
      } else {
        periodReceivedMinor += amt;
        repaymentCount += 1;
      }
    }

    if (dateStr <= periodEndStr) {
      if (tx.transaction_type === 'GIVEN') {
        cumulativeGivenMinor += amt;
      } else {
        cumulativeReceivedMinor += amt;
      }
    }
  }

  const netCashFlowMinor = periodReceivedMinor - periodGivenMinor;
  const outstandingMinor = Math.max(
    cumulativeGivenMinor - cumulativeReceivedMinor,
    0
  );

  let periodProfitLossPercentage: number | null = null;
  if (periodGivenMinor > 0) {
    periodProfitLossPercentage = Number(
      (
        ((periodReceivedMinor - periodGivenMinor) / periodGivenMinor) *
        100
      ).toFixed(2)
    );
  }

  return {
    periodGiven: fromMinorUnits(periodGivenMinor),
    periodReceived: fromMinorUnits(periodReceivedMinor),
    netCashFlow: fromMinorUnits(netCashFlowMinor),
    outstandingAsOfPeriodEnd: fromMinorUnits(outstandingMinor),
    periodProfitLossAmount: fromMinorUnits(netCashFlowMinor),
    periodProfitLossPercentage,
    lendingCount,
    repaymentCount,
  };
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode,
  locale: 'en-US' | 'en-IN' = 'en-US'
): string {
  const absFormatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));

  const sign = amount < 0 ? '-' : '';
  if (currency === 'INR') {
    return `${sign}₹${absFormatted}`;
  }
  return `${sign}QAR ${absFormatted}`;
}

export function formatPercentage(value: number | null): string {
  if (value === null) return 'N/A';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDate(
  dateStr: string,
  format: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' = 'YYYY-MM-DD'
): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [y, m, d] = dateStr.slice(0, 10).split('-');
  if (format === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return `${y}-${m}-${d}`;
}

export function calculateInstalmentDetails(
  instalment: import('./types').Instalment,
  payments: import('./types').Payment[],
  todayStr: string = new Date().toISOString().slice(0, 10)
): import('./types').InstalmentWithPayments {
  const scheduledMinor = toMinorUnits(instalment.scheduled_amount);
  let receivedMinor = 0;
  for (const p of payments) {
    receivedMinor += toMinorUnits(p.amount_received);
  }
  const remainingMinor = Math.max(scheduledMinor - receivedMinor, 0);

  let status: import('./types').InstalmentStatus = 'NOT_RECEIVED';
  if (receivedMinor >= scheduledMinor && scheduledMinor > 0) {
    status = 'RECEIVED';
  } else if (receivedMinor > 0) {
    status = 'PARTIALLY_RECEIVED';
  }

  const isOverdue =
    remainingMinor > 0 && instalment.scheduled_date < todayStr;

  return {
    ...instalment,
    amountReceived: fromMinorUnits(receivedMinor),
    remainingAmount: fromMinorUnits(remainingMinor),
    status,
    isOverdue,
    payments,
  };
}

export function calculateLoanSummary(
  amountGiven: number,
  instalments: import('./types').InstalmentWithPayments[]
): import('./types').LoanSummary {
  const givenMinor = toMinorUnits(amountGiven);
  let scheduledMinor = 0;
  let receivedMinor = 0;

  for (const inst of instalments) {
    scheduledMinor += toMinorUnits(inst.scheduled_amount);
    receivedMinor += toMinorUnits(inst.amountReceived);
  }

  const remainingMinor = Math.max(scheduledMinor - receivedMinor, 0);
  const extraExpectedMinor = scheduledMinor - givenMinor;
  const actualProfitLossMinor = receivedMinor - givenMinor;

  const expectedPercentage =
    givenMinor > 0
      ? Number((((scheduledMinor - givenMinor) / givenMinor) * 100).toFixed(2))
      : null;

  const actualProfitLossPercentage =
    givenMinor > 0
      ? Number((((receivedMinor - givenMinor) / givenMinor) * 100).toFixed(2))
      : null;

  return {
    totalGiven: fromMinorUnits(givenMinor),
    totalScheduled: fromMinorUnits(scheduledMinor),
    totalReceived: fromMinorUnits(receivedMinor),
    remainingScheduled: fromMinorUnits(remainingMinor),
    extraExpected: fromMinorUnits(extraExpectedMinor),
    expectedPercentage,
    actualProfitLossAmount: fromMinorUnits(actualProfitLossMinor),
    actualProfitLossPercentage,
    outstandingBalance: fromMinorUnits(remainingMinor),
  };
}

export function computeInvestmentStatus(
  originalAmount: number,
  totalReturned: number,
  realisedLoss: number
): import('./types').InvestmentStatus {
  const invMinor = toMinorUnits(originalAmount);
  const retMinor = toMinorUnits(totalReturned);
  const lossMinor = toMinorUnits(realisedLoss);

  if (retMinor > invMinor) return 'PROFITABLE';
  if (lossMinor > 0 && retMinor + lossMinor >= invMinor) return 'LOSS_CLOSED';
  if (retMinor >= invMinor && invMinor > 0) return 'FULLY_RECOVERED';
  if (retMinor > 0) return 'PARTIALLY_RECOVERED';
  return 'ACTIVE';
}

export function calculateInvestmentSummary(
  investments: Pick<import('./types').Investment, 'original_amount'>[],
  recoveries: Pick<import('./types').InvestmentRecovery, 'amount_returned'>[],
  losses: Pick<import('./types').InvestmentLoss, 'amount_declared_lost'>[]
): import('./types').InvestmentSummary {
  let invMinor = 0;
  for (const inv of investments) invMinor += toMinorUnits(inv.original_amount);

  let retMinor = 0;
  for (const r of recoveries) retMinor += toMinorUnits(r.amount_returned);

  let lossMinor = 0;
  for (const l of losses) lossMinor += toMinorUnits(l.amount_declared_lost);

  const outstandingMinor = Math.max(invMinor - retMinor - lossMinor, 0);
  const actualProfitMinor = Math.max(retMinor - invMinor, 0);
  const netResultMinor = retMinor + lossMinor - invMinor;

  const profitLossPercentage =
    invMinor > 0
      ? Number((((retMinor - invMinor) / invMinor) * 100).toFixed(2))
      : null;

  const realisedLossRatio =
    invMinor > 0 ? Number(((lossMinor / invMinor) * 100).toFixed(2)) : null;

  return {
    totalInvested: fromMinorUnits(invMinor),
    totalReturned: fromMinorUnits(retMinor),
    outstandingAmount: fromMinorUnits(outstandingMinor),
    realisedLoss: fromMinorUnits(lossMinor),
    actualProfit: fromMinorUnits(actualProfitMinor),
    netFinancialResult: fromMinorUnits(netResultMinor),
    profitLossPercentage,
    realisedLossRatio,
  };
}
