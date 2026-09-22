import type { Transaction, RecurringExpense, Profile, Category, BudgetSummary, CategorySpending } from '@/types';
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
  transactions: Transaction[]
): BudgetSummary {
  const monthlyTotal = profile.monthly_amount || 0;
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

  const spent = transactions
    .filter((t) => t.type === 'expense' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const rolloverAmount = calculateRolloverSurplus(profile, recurring, transactions);

  const safeToSpend = monthlyTotal + rolloverAmount - protectedMoney - committedMoney - spent;
  const daysRemaining = getDaysRemainingInMonth();
  const dailySafeSpending = daysRemaining > 0 ? safeToSpend / daysRemaining : 0;

  return {
    monthlyTotal,
    protectedMoney,
    committedMoney,
    spent,
    safeToSpend: Math.max(0, safeToSpend),
    dailySafeSpending: dailySafeSpending > 0 ? dailySafeSpending : 0,
    daysRemaining,
    rolloverAmount,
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
        .reduce((sum, t) => sum + (t.amount || 0), 0);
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
