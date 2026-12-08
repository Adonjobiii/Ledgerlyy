export type CurrencyCode = 'QAR' | 'INR';

export type TransactionType = 'GIVEN' | 'RECEIVED';

export type PersonStatus = 'ACTIVE' | 'ARCHIVED';

export interface Person {
  person_id: string;
  full_name: string;
  phone_number: string;
  address: string | null;
  currency_code: CurrencyCode;
  created_at: string;
  notes: string | null;
  status: PersonStatus;
  qar_to_inr_rate?: number | null;
  is_sample?: number;
}

export interface Transaction {
  transaction_id: string;
  person_id: string;
  transaction_type: TransactionType;
  amount: number;
  currency_code: CurrencyCode;
  transaction_date: string; // YYYY-MM-DD
  description: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  is_sample?: number;
}

export interface FinancialSummary {
  totalGiven: number;
  totalReceived: number;
  outstandingBalance: number;
  profitAmount: number;
  profitLossAmount: number;
  profitLossPercentage: number | null; // null when totalGiven === 0 and totalReceived > 0 (N/A)
}

export interface PersonWithSummary extends Person {
  summary: FinancialSummary;
  transactionCount: number;
}

export interface PeriodReportSummary {
  periodGiven: number;
  periodReceived: number;
  netCashFlow: number;
  outstandingAsOfPeriodEnd: number;
  periodProfitLossAmount: number;
  periodProfitLossPercentage: number | null;
  lendingCount: number;
  repaymentCount: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  numberFormat: 'en-US' | 'en-IN';
  defaultCurrency: CurrencyCode;
  qarToInrRate: number | null;
}

export type InstalmentStatus =
  | 'NOT_RECEIVED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED';

export interface Loan {
  loan_id: string;
  person_id: string;
  amount_given: number;
  date_given: string; // YYYY-MM-DD
  currency_code: CurrencyCode;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Instalment {
  instalment_id: string;
  loan_id: string;
  instalment_number: number;
  scheduled_amount: number;
  scheduled_date: string; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface Payment {
  payment_id: string;
  instalment_id: string;
  loan_id: string;
  person_id: string;
  amount_received: number;
  payment_date: string; // YYYY-MM-DD
  currency_code: CurrencyCode;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InstalmentWithPayments extends Instalment {
  amountReceived: number;
  remainingAmount: number;
  status: InstalmentStatus;
  isOverdue: boolean;
  payments: Payment[];
}

export interface LoanSummary {
  totalGiven: number;
  totalScheduled: number;
  totalReceived: number;
  remainingScheduled: number;
  extraExpected: number;
  expectedPercentage: number | null;
  actualProfitLossAmount: number;
  actualProfitLossPercentage: number | null;
  outstandingBalance: number;
}

export interface LoanWithDetails extends Loan {
  instalments: InstalmentWithPayments[];
  summary: LoanSummary;
}

export type InvestmentStatus =
  | 'ACTIVE'
  | 'PARTIALLY_RECOVERED'
  | 'FULLY_RECOVERED'
  | 'LOSS_CLOSED'
  | 'PROFITABLE';

export interface Investment {
  investment_id: string;
  investment_name: string;
  phone_number: string | null;
  description: string | null;
  original_amount: number;
  currency_code: CurrencyCode;
  investment_date: string; // YYYY-MM-DD
  notes: string | null;
  status: InvestmentStatus;
  created_at: string;
  updated_at: string;
}

export interface InvestmentRecovery {
  recovery_id: string;
  investment_id: string;
  amount_returned: number;
  return_date: string; // YYYY-MM-DD
  currency_code: CurrencyCode;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvestmentLoss {
  loss_id: string;
  investment_id: string;
  amount_declared_lost: number;
  loss_date: string; // YYYY-MM-DD
  reason: string | null;
  created_at: string;
}

export interface InvestmentSummary {
  totalInvested: number;
  totalReturned: number;
  outstandingAmount: number;
  realisedLoss: number;
  actualProfit: number;
  netFinancialResult: number; // Total Returned + Total Realised Loss - Total Invested
  profitLossPercentage: number | null; // ((Total Returned - Total Invested) / Total Invested) * 100
  realisedLossRatio: number | null; // (Total Realised Loss / Total Invested) * 100
}

export interface InvestmentWithDetails extends Investment {
  recoveries: InvestmentRecovery[];
  losses: InvestmentLoss[];
  summary: InvestmentSummary;
}
