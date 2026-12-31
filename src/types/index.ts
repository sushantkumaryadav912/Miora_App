export type Currency = {
  code: string;
  symbol: string;
  name: string;
  locale: string;
};

export type WalletAccount = {
  id: string;
  name: string;
  balance: number;
  /** Optional ISO currency code (e.g. 'INR', 'USD', 'EUR'). Defaults to profile.currency. */
  currency?: string;
};

export type BankAccount = {
  id: string;
  name: string;
  balance: number;
};

export type CurrencyAccountConfig = {
  currency: string;
  cash_balance?: number;
  bank_upi_balance?: number;
  wallet_balances?: WalletAccount[];
  credit_card_limit?: number;
  credit_card_cap_percent?: number;
  credit_card_used?: number;
  monthly_amount?: number;
  salary_day?: number;
};

/**
 * Stored in Firestore at users/{uid}
 * The `id` field is the Firebase Auth UID (not stored inside the doc itself,
 * but populated from auth.currentUser.uid when needed).
 */
export type Profile = {
  uid: string;
  display_name: string;
  email: string;
  photo_url: string | null;
  currency: string;
  /** Optional additional currencies tracked separately from the primary currency */
  secondary_currencies?: string[];
  /** Per-currency balance & card configs keyed by ISO currency code (e.g. 'NPR', 'USD') */
  secondary_accounts?: Record<string, CurrencyAccountConfig>;
  monthly_amount: number;
  savings_amount: number;
  emergency_target: number;
  emergency_current: number;
  emergency_monthly: number;
  /** Currencies used for emergency fund (defaults to [profile.currency]) */
  emergency_currencies?: string[];
  /** Per-currency emergency fund targets keyed by ISO currency code */
  emergency_targets?: Record<string, { target: number; monthly: number }>;
  /** Opening / initial total liquid balance (kept in sync with cash + bank/UPI + wallets) */
  current_balance?: number;
  /** Opening physical cash balance */
  cash_balance?: number;
  /** Opening combined bank & UPI balance (UPI deducts directly from bank) */
  bank_upi_balance?: number;
  /** Optional multiple named bank / UPI accounts */
  bank_accounts?: BankAccount[];
  /** App-specific wallet balances (e.g. FamPay, Paytm Wallet, Amazon Pay) */
  wallet_balances?: WalletAccount[];
  /** Persisted daily budget streak tracking */
  streak_count?: number;
  last_check_in_date?: string;
  /** Total credit card limit */
  credit_card_limit?: number;
  /** Recommended safe utilization percentage cap (default 30) */
  credit_card_cap_percent?: number;
  /** Opening credit card balance already used */
  credit_card_used?: number;
  /** Day of the month when salary or main monthly income is credited (1 - 31, default 1) */
  salary_day?: number;
  /** Whether the 11 PM nightly behavior report notification is enabled */
  nightly_report_enabled?: boolean;
  /** Hour of day (0-23) for the nightly behavior report (default 23 = 11:00 PM) */
  nightly_report_hour?: number;
  rollover_enabled?: boolean;
  /** Amount the user manually seeded as their starting rollover surplus (set once on first enable) */
  initial_rollover_amount?: number;
  /** True after the user has confirmed their initial rollover seed — subsequent months are auto-calculated */
  rollover_seed_set?: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  budget_limit: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank' | 'wallet' | 'other';
export type TransactionSource = 'manual' | 'voice' | 'widget' | 'upi_screenshot' | 'receipt';
export type TransactionType = 'expense' | 'income' | 'transfer';

export type Transaction = {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  type: TransactionType;
  category_id: string | null;
  merchant: string | null;
  description: string | null;
  date: string;
  payment_method: PaymentMethod | null;
  source: TransactionSource;
  notes: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  is_split?: boolean;
  split_shares?: { person_name: string; amount: number; settled?: boolean; debt_id?: string }[];
  user_share?: number;
  /** Optional manual flag marking an impulse / mood purchase */
  is_mood_purchase?: boolean;
  /** Optional wallet identifier when payment_method === 'wallet' */
  wallet_id?: string | null;
  wallet_name?: string | null;
};

export type RecurringFrequency = 'weekly' | '28_days' | 'monthly' | 'yearly';

export type RecurringExpense = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  frequency: RecurringFrequency;
  category_id: string | null;
  start_date?: string | null;
  end_date?: string | null;
  next_due_date: string;
  is_paused: boolean;
  is_loan?: boolean;
  lender_name?: string | null;
  total_principal?: number | null;
  total_installments?: number | null;
  paid_installments?: number | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
};

export type DebtType = 'lent' | 'borrowed';
export type DebtStatus = 'pending' | 'settled' | 'partial';

export type Debt = {
  id: string;
  user_id: string;
  person_name: string;
  amount: number;
  remaining_amount: number;
  type: DebtType;
  status: DebtStatus;
  due_date?: string | null;
  notes?: string | null;
  transaction_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type Goal = {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  monthly_contribution: number;
  color: string;
  created_at: string;
  updated_at: string;
};

export type BudgetSummary = {
  monthlyTotal: number;
  protectedMoney: number;
  committedMoney: number;
  spent: number;
  safeToSpend: number;
  dailySafeSpending: number;
  daysRemaining: number;
  rolloverAmount?: number;
  netDebtsReceivable?: number;
  netDebtsPayable?: number;
  extraIncome?: number;
  /** Real-time liquid cash currently in hand/bank (initial balance + all income - all expenses) */
  currentBalance: number;
  /** Scheduled salary arrival day (1-31) */
  salaryDay: number;
  /** Whether the current cycle's salary has arrived */
  isSalaryCredited: boolean;
  /** Number of days remaining until salary day (0 if already credited) */
  daysUntilSalary: number;
  /** Base expected salary amount */
  salaryAmount: number;
  /** Daily safe spending rate before salary arrives */
  dailySafeBeforeSalary?: number;
  /** Baseline daily budget at the start of the month (monthlyPool / daysInMonth) */
  baseDailyBudget: number;
  /** Actual recalculated daily budget for today */
  todayDailyBudget: number;
  /** Total personal expenses logged today */
  spentToday: number;
  /** Remaining allowance for today (negative when overspent) */
  remainingToday: number;
  /** Percentage of today's daily budget used (0+) */
  todayPercentUsed: number;
  /** True when spentToday exceeds todayDailyBudget */
  isOverspentToday: boolean;
  /** Amount exceeded over today's daily budget (0 if under budget) */
  overspentTodayAmount: number;
  /** Projected daily budget for remaining days starting tomorrow */
  tomorrowDailyBudget: number;
  /** Consecutive days staying within daily budget */
  currentStreak: number;
  /** Cumulative overspend across all days of the current month */
  badDecisionsFund: number;
  /** Count of mood/impulse purchases logged this month */
  moodPurchaseCount: number;
  /** Total spent on mood/impulse purchases this month */
  moodPurchaseTotal: number;
};

export type DailyBudgetEntry = {
  date: string;
  day: number;
  spent: number;
  dailyBudget: number;
  delta: number;
  isUnder: boolean;
  isToday: boolean;
};

export type CategorySpending = {
  category: Category;
  spent: number;
  limit: number;
  percentage: number;
  remaining: number;
};
