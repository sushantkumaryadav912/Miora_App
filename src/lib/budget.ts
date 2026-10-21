import type { Transaction, RecurringExpense, Profile, Category, BudgetSummary, CategorySpending, Debt } from '@/types';
import { getDaysRemainingInMonth } from './format';

export function isCurrentMonth(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

/**
 * Calculates unspent budget surplus carried forward from the previous month.
 *
 * Logic:
 *  - If rollover is disabled → 0
 *  - If rollover seed has NOT been set yet → 0 (user hasn't confirmed their opening balance)
 *  - For the FIRST month after enabling rollover (no previous-month transactions) →
 *      use `initial_rollover_amount` supplied by the user
 *  - For SUBSEQUENT months → auto-calculate from actual previous-month spend
 */
export function calculateRolloverSurplus(
  profile: Profile,
  recurring: RecurringExpense[],
  transactions: Transaction[]
): number {
  if (!profile.rollover_enabled) return 0;
  // Seed hasn't been confirmed yet — don't apply anything
  if (!profile.rollover_seed_set) return 0;

  const now = new Date();
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthYear = lastMonthDate.getFullYear();
  const lastMonth = lastMonthDate.getMonth();

  // Check if any expense transactions exist in the previous calendar month
  const hadLastMonthActivity = transactions.some((t) => {
    if (t.type !== 'expense') return false;
    const d = new Date(t.date);
    return d.getFullYear() === lastMonthYear && d.getMonth() === lastMonth;
  });

  // No previous-month data → use the seed the user entered manually
  if (!hadLastMonthActivity) {
    return Math.max(0, profile.initial_rollover_amount ?? 0);
  }

  // Auto-calculate from real previous-month data
  const monthlyTotal = profile.monthly_amount || 0;
  const protectedMoney = (profile.savings_amount || 0) + (profile.emergency_monthly || 0);

  const committedMoney = recurring
    .filter((r) => !r.is_paused)
    .reduce((sum, r) => {
      let monthlyEquivalent = r.amount || 0;
      if (r.frequency === 'weekly') {
        monthlyEquivalent = (r.amount || 0) * 4.33;
      } else if (r.frequency === '28_days') {
        monthlyEquivalent = ((r.amount || 0) / 28) * 30.41;
      } else if (r.frequency === 'yearly') {
        monthlyEquivalent = (r.amount || 0) / 12;
      }
      return sum + monthlyEquivalent;
    }, 0);

  const lastMonthExpenses = transactions
    .filter((t) => {
      if (t.type !== 'expense') return false;
      const d = new Date(t.date);
      return d.getFullYear() === lastMonthYear && d.getMonth() === lastMonth;
    })
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const baseUnspent = monthlyTotal - protectedMoney - committedMoney - lastMonthExpenses;
  return Math.max(0, baseUnspent);
}

export function calculateBudgetSummary(
  profile: Profile,
  recurring: RecurringExpense[],
  transactions: Transaction[],
  debts?: Debt[]
): BudgetSummary {
  // Current real-time liquid cash balance:
  // Starts with initial balance set by user, plus all income received minus all personal expenses spent
  const initialBalance = profile.current_balance ?? 0;
  const allTimeIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const allTimeExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => {
      const amt = (t.is_split && typeof t.user_share === 'number') ? t.user_share : (t.amount || 0);
      return sum + amt;
    }, 0);
  const currentBalance = initialBalance + allTimeIncome - allTimeExpense;

  // Salary Schedule & Payday timing
  const now = new Date();
  const currentDay = now.getDate();
  const salaryDay = profile.salary_day ?? 1;
  const salaryAmount = profile.monthly_amount || 0;

  // Check if salary for the current month has already arrived
  const hasExplicitSalaryTxn = transactions.some(
    (t) =>
      t.type === 'income' &&
      isCurrentMonth(t.date) &&
      (t.description?.toLowerCase().includes('salary') ||
        t.merchant?.toLowerCase().includes('salary') ||
        (salaryAmount > 0 && t.amount >= salaryAmount * 0.8))
  );

  const isSalaryCredited = currentDay >= salaryDay || hasExplicitSalaryTxn;
  const daysUntilSalary = isSalaryCredited ? 0 : Math.max(0, salaryDay - currentDay);

  // Extra income logged this month (from QuickSpend Income)
  const extraIncome = transactions
    .filter((t) => t.type === 'income' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const monthlyTotal = salaryAmount + extraIncome;
  const protectedMoney = (profile.savings_amount || 0) + (profile.emergency_monthly || 0);
  const todayStr = new Date().toISOString().split('T')[0];

  const committedMoney = recurring
    .filter((r) => {
      if (r.is_paused) return false;
      if (r.start_date && r.start_date > todayStr) return false;
      if (r.end_date && r.end_date < todayStr) return false;
      return true;
    })
    .reduce((sum, r) => {
      let monthlyEquivalent = r.amount || 0;
      if (r.frequency === 'weekly') {
        monthlyEquivalent = (r.amount || 0) * 4.33;
      } else if (r.frequency === '28_days') {
        monthlyEquivalent = ((r.amount || 0) / 28) * 30.41;
      } else if (r.frequency === 'yearly') {
        monthlyEquivalent = (r.amount || 0) / 12;
      }
      return sum + monthlyEquivalent;
    }, 0);

  // If a transaction is split, count user's net share rather than the gross bill
  const spent = transactions
    .filter((t) => t.type === 'expense' && isCurrentMonth(t.date))
    .reduce((sum, t) => {
      const amt = (t.is_split && typeof t.user_share === 'number') ? t.user_share : (t.amount || 0);
      return sum + amt;
    }, 0);

  const rolloverAmount = calculateRolloverSurplus(profile, recurring, transactions);

  // When salary is credited, safeToSpend reflects the full month's planned model.
  // When salary is NOT yet credited, the user is living on their actual liquid cash (currentBalance).
  let safeToSpend: number;
  let dailySafeBeforeSalary: number | undefined;

  if (isSalaryCredited) {
    safeToSpend = monthlyTotal + rolloverAmount - protectedMoney - committedMoney - spent;
  } else {
    // Available liquid cash in hand
    safeToSpend = Math.max(0, currentBalance);
    if (daysUntilSalary > 0) {
      dailySafeBeforeSalary = safeToSpend / daysUntilSalary;
    }
  }

  const daysRemaining = getDaysRemainingInMonth();
  const dailySafeSpending = (!isSalaryCredited && daysUntilSalary > 0 && dailySafeBeforeSalary !== undefined)
    ? dailySafeBeforeSalary
    : (daysRemaining > 0 ? safeToSpend / daysRemaining : 0);

  let netDebtsReceivable = 0;
  let netDebtsPayable = 0;
  if (debts) {
    debts.forEach((d) => {
      if (d.status !== 'settled') {
        const val = d.remaining_amount != null ? d.remaining_amount : d.amount;
        if (d.type === 'lent') netDebtsReceivable += val;
        if (d.type === 'borrowed') netDebtsPayable += val;
      }
    });
  }

  return {
    monthlyTotal,
    protectedMoney,
    committedMoney,
    spent,
    safeToSpend: Math.max(0, safeToSpend),
    dailySafeSpending: dailySafeSpending > 0 ? dailySafeSpending : 0,
    daysRemaining,
    rolloverAmount,
    netDebtsReceivable,
    netDebtsPayable,
    extraIncome: extraIncome > 0 ? extraIncome : undefined,
    currentBalance,
    salaryDay,
    isSalaryCredited,
    daysUntilSalary,
    salaryAmount,
    dailySafeBeforeSalary,
  };
}

export function calculateCategorySpending(
  categories: Category[],
  transactions: Transaction[]
): CategorySpending[] {
  return categories
    .map((category) => {
      const spent = transactions
        .filter((t) => t.category_id === category.id && t.type === 'expense' && isCurrentMonth(t.date))
        .reduce((sum, t) => {
          const amt = (t.is_split && typeof t.user_share === 'number') ? t.user_share : (t.amount || 0);
          return sum + amt;
        }, 0);
      const limit = category.budget_limit || 0;
      const percentage = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
      const remaining = Math.max(0, limit - spent);
      return { category, spent, limit, percentage, remaining };
    })
    .sort((a, b) => b.spent - a.spent);
}

export function getSpendingInsights(
  categorySpending: CategorySpending[],
  summary: BudgetSummary
): string[] {
  const insights: string[] = [];

  if (summary.rolloverAmount && summary.rolloverAmount > 0) {
    insights.push(`Carried forward ${summary.rolloverAmount.toLocaleString()} unspent surplus from last month.`);
  }

  if (summary.safeToSpend > 0) {
    insights.push(`You have ${summary.safeToSpend.toLocaleString()} of safe-to-spend money remaining.`);
  }

  const overBudget = categorySpending.filter((c) => c.limit > 0 && c.spent > c.limit);
  if (overBudget.length > 0) {
    insights.push(`${overBudget[0].category.name} spending is ${(overBudget[0].spent - overBudget[0].limit).toLocaleString()} over the monthly target.`);
  }

  const nearLimit = categorySpending.filter((c) => c.limit > 0 && c.percentage >= 80 && c.percentage < 100);
  if (nearLimit.length > 0) {
    insights.push(`${nearLimit[0].category.name} has reached ${Math.round(nearLimit[0].percentage)}% of its monthly budget.`);
  }

  if (summary.dailySafeSpending > 0) {
    insights.push(`Your safe daily spending target is ${Math.round(summary.dailySafeSpending).toLocaleString()}/day.`);
  }

  return insights;
}
