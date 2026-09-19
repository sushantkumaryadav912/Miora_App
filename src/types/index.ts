export type Currency = {
  code: string;
  symbol: string;
  name: string;
  locale: string;
};

export type Profile = {
  id: string;
  display_name: string;
  email: string;
  photo_url: string | null;
  currency: string;
  monthly_amount: number;
  savings_amount: number;
  emergency_target: number;
  emergency_current: number;
  emergency_monthly: number;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type Workspace = {
  id: string;
  name: string;
  type: 'personal' | 'shared';
  default_currency: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  workspace_id: string;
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
  workspace_id: string;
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
};

export type RecurringExpense = {
  id: string;
  workspace_id: string;
  name: string;
  amount: number;
  currency: string;
  frequency: 'weekly' | 'monthly' | 'yearly';
  category_id: string | null;
  next_due_date: string;
  is_paused: boolean;
  created_at: string;
  updated_at: string;
  category?: Category | null;
};

export type Goal = {
  id: string;
  workspace_id: string;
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
};

export type CategorySpending = {
  category: Category;
  spent: number;
  limit: number;
  percentage: number;
  remaining: number;
};
