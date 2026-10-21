export type Currency = {
  code: string;
  symbol: string;
  name: string;
  locale: string;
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
  monthly_amount: number;
  savings_amount: number;
  emergency_target: number;
  emergency_current: number;
  emergency_monthly: number;
  /** Opening / initial liquid balance in hand and bank accounts */
  current_balance?: number;
  /** Day of the month when salary or main monthly income is credited (1 - 31, default 1) */
  salary_day?: number;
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

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank' | 'other';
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
};

export type CategorySpending = {
  category: Category;
  spent: number;
  limit: number;
  percentage: number;
  remaining: number;
};
