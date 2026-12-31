import type {
  Transaction,
  RecurringExpense,
  Profile,
  Category,
  BudgetSummary,
  CategorySpending,
  Debt,
  DailyBudgetEntry,
} from '@/types';
import { getDaysRemainingInMonth } from './format';

export function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTxnDateKey(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 10);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return getDateKey(new Date());
  return getDateKey(d);
}

export function isToday(dateStr: string): boolean {
  return getTxnDateKey(dateStr) === getDateKey(new Date());
}

export function getPersonalAmount(t: Transaction): number {
  return t.is_split && typeof t.user_share === 'number' ? t.user_share : t.amount || 0;
}

export function isCurrentMonth(dateStr: string): boolean {
  const key = getTxnDateKey(dateStr);
  const now = new Date();
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return key.startsWith(yearMonth);
}

export function isBeforeTodayInCurrentMonth(dateStr: string): boolean {
  const key = getTxnDateKey(dateStr);
  const todayKey = getDateKey(new Date());
  return isCurrentMonth(dateStr) && key < todayKey;
}

export function getDaysInMonth(date: Date = new Date()): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function getMonthlyCommittedMoney(recurring: RecurringExpense[]): number {
  const todayStr = getDateKey(new Date());
  return recurring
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
}

/**
 * Calculates day-by-day spend vs. dynamically recalculated daily budget
 * from the 1st of the current month through today.
 */
export function calculateDailyHistory(
  profile: Profile,
  recurring: RecurringExpense[],
  transactions: Transaction[]
): DailyBudgetEntry[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const currentDay = now.getDate();
  const totalDays = getDaysInMonth(now);
  const todayKey = getDateKey(now);

  const primaryCurrency = profile.currency || 'USD';
  const primaryTxns = transactions.filter(
    (t) => (t.currency || primaryCurrency) === primaryCurrency
  );

  const salaryAmount = profile.monthly_amount || 0;
  const isBalanceBasedMode = salaryAmount <= 0;
  const extraIncome = primaryTxns
    .filter((t) => t.type === 'income' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const monthlySpent = primaryTxns
    .filter((t) => t.type === 'expense' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);
  const allTimeIncome = primaryTxns
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const allTimeExpense = primaryTxns
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);
  const currentBalance = (profile.current_balance ?? 0) + allTimeIncome - allTimeExpense;

  const monthlyTotal = salaryAmount + extraIncome;
  const protectedMoney = (profile.savings_amount || 0) + (profile.emergency_monthly || 0);
  const committedMoney = getMonthlyCommittedMoney(recurring);
  const rolloverAmount = calculateRolloverSurplus(profile, recurring, primaryTxns);

  // When monthly_amount is 0, budget from liquid balance minus protected/committed funds.
  // When monthly_amount > 0, budget strictly from monthly income + rollover (never mixing saved balance).
  const monthlyPool = isBalanceBasedMode
    ? currentBalance + monthlySpent - protectedMoney - committedMoney
    : monthlyTotal + rolloverAmount - protectedMoney - committedMoney;

  const spendByDay: Record<string, number> = {};
  primaryTxns.forEach((t) => {
    if (t.type !== 'expense' || !isCurrentMonth(t.date)) return;
    const key = getTxnDateKey(t.date);
    spendByDay[key] = (spendByDay[key] || 0) + getPersonalAmount(t);
  });

  const entries: DailyBudgetEntry[] = [];
  let runningSpent = 0;

  for (let day = 1; day <= currentDay; day++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const daysRemainingFromDay = totalDays - day + 1;
    const dailyBudget = daysRemainingFromDay > 0
      ? Math.max(0, (monthlyPool - runningSpent) / daysRemainingFromDay)
      : 0;
    const spent = spendByDay[dateKey] || 0;
    const delta = dailyBudget - spent;

    entries.push({
      date: dateKey,
      day,
      spent,
      dailyBudget,
      delta,
      isUnder: spent <= dailyBudget + 0.01,
      isToday: dateKey === todayKey,
    });

    runningSpent += spent;
  }

  return entries;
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

  const primaryCurrency = profile.currency || 'USD';
  const primaryTxns = transactions.filter(
    (t) => (t.currency || primaryCurrency) === primaryCurrency
  );

  // Check if any expense transactions exist in the previous calendar month
  const hadLastMonthActivity = primaryTxns.some((t) => {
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

  const lastMonthExpenses = primaryTxns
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
  // Strictly isolate budget math to the user's primary currency
  const primaryCurrency = profile.currency || 'USD';
  const primaryTxns = transactions.filter(
    (t) => (t.currency || primaryCurrency) === primaryCurrency
  );

  // Current real-time liquid cash balance:
  // Starts with initial balance set by user, plus all income received minus all personal expenses spent
  const initialBalance = profile.current_balance ?? 0;
  const allTimeIncome = primaryTxns
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const allTimeExpense = primaryTxns
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);
  const currentBalance = initialBalance + allTimeIncome - allTimeExpense;

  // Salary Schedule & Payday timing
  const now = new Date();
  const currentDay = now.getDate();
  const salaryDay = profile.salary_day ?? 1;
  const salaryAmount = profile.monthly_amount || 0;

  // Check if salary for the current month has already arrived
  const hasExplicitSalaryTxn = primaryTxns.some(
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
  const extraIncome = primaryTxns
    .filter((t) => t.type === 'income' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const monthlyTotal = salaryAmount + extraIncome;
  const protectedMoney = (profile.savings_amount || 0) + (profile.emergency_monthly || 0);
  const committedMoney = getMonthlyCommittedMoney(recurring);

  // If a transaction is split, count user's net share rather than the gross bill
  const spent = primaryTxns
    .filter((t) => t.type === 'expense' && isCurrentMonth(t.date))
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);

  const spentToday = primaryTxns
    .filter((t) => t.type === 'expense' && isToday(t.date))
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);

  const spentBeforeToday = primaryTxns
    .filter((t) => t.type === 'expense' && isBeforeTodayInCurrentMonth(t.date))
    .reduce((sum, t) => sum + getPersonalAmount(t), 0);

  const isBalanceBasedMode = salaryAmount <= 0;
  const rolloverAmount = calculateRolloverSurplus(profile, recurring, primaryTxns);
  const monthlyPool = isBalanceBasedMode
    ? currentBalance + spent - protectedMoney - committedMoney
    : monthlyTotal + rolloverAmount - protectedMoney - committedMoney;

  // 3 modes:
  // 1) No monthly salary configured (monthly_amount === 0): live off currentBalance minus protected & committed.
  // 2) Salary configured & credited: live off monthly income + rollover minus protected & committed (never mixes savings).
  // 3) Salary configured & not yet credited: live off currentBalance until salaryDay.
  let safeToSpend: number;
  let dailySafeBeforeSalary: number | undefined;

  if (isBalanceBasedMode) {
    safeToSpend = Math.max(0, currentBalance - protectedMoney - committedMoney);
  } else if (isSalaryCredited) {
    safeToSpend = monthlyPool - spent;
  } else {
    // Available liquid cash in hand
    safeToSpend = Math.max(0, currentBalance);
    if (daysUntilSalary > 0) {
      dailySafeBeforeSalary = safeToSpend / daysUntilSalary;
    }
  }

  const daysRemaining = getDaysRemainingInMonth();
  const totalDaysInMonth = getDaysInMonth(now);

  // Dynamic daily budget recalculation
  let baseDailyBudget = 0;
  let todayDailyBudget = 0;
  let daysAfterToday = 0;
  let poolAfterToday = 0;

  if (isBalanceBasedMode) {
    const startOfMonthPool = Math.max(0, currentBalance + spent - protectedMoney - committedMoney);
    const startOfTodayPool = Math.max(0, currentBalance + spentToday - protectedMoney - committedMoney);
    baseDailyBudget = totalDaysInMonth > 0 ? startOfMonthPool / totalDaysInMonth : 0;
    todayDailyBudget = daysRemaining > 0 ? startOfTodayPool / daysRemaining : 0;
    daysAfterToday = Math.max(0, daysRemaining - 1);
    poolAfterToday = Math.max(0, currentBalance - protectedMoney - committedMoney);
  } else if (isSalaryCredited) {
    baseDailyBudget = totalDaysInMonth > 0 ? Math.max(0, monthlyPool / totalDaysInMonth) : 0;
    todayDailyBudget = daysRemaining > 0 ? Math.max(0, (monthlyPool - spentBeforeToday) / daysRemaining) : 0;
    daysAfterToday = Math.max(0, daysRemaining - 1);
    poolAfterToday = monthlyPool - spentBeforeToday - spentToday;
  } else {
    const preSalaryDays = daysUntilSalary > 0 ? daysUntilSalary : daysRemaining;
    const cashStartOfToday = Math.max(0, currentBalance + spentToday);
    baseDailyBudget = preSalaryDays > 0 ? cashStartOfToday / preSalaryDays : 0;
    todayDailyBudget = baseDailyBudget;
    daysAfterToday = Math.max(0, preSalaryDays - 1);
    poolAfterToday = currentBalance;
  }

  const remainingToday = todayDailyBudget - spentToday;
  const todayPercentUsed = todayDailyBudget > 0
    ? (spentToday / todayDailyBudget) * 100
    : spentToday > 0 ? 100 : 0;
  const isOverspentToday = spentToday > todayDailyBudget + 0.01;
  const overspentTodayAmount = isOverspentToday ? spentToday - todayDailyBudget : 0;
  const tomorrowDailyBudget = daysAfterToday > 0
    ? Math.max(0, poolAfterToday / daysAfterToday)
    : Math.max(0, poolAfterToday);

  const dailySafeSpending = isOverspentToday ? tomorrowDailyBudget : todayDailyBudget;

  // Streak & Bad Decisions Fund from current month's daily history
  const dailyHistory = calculateDailyHistory(profile, recurring, primaryTxns);
  const badDecisionsFund = dailyHistory.reduce(
    (sum, entry) => sum + (entry.spent > entry.dailyBudget ? entry.spent - entry.dailyBudget : 0),
    0
  );

  // Streak only counts days on/after the account existed (never pre-signup days!)
  const todayKey = getDateKey(now);
  const accountStartKey = profile.created_at ? getTxnDateKey(profile.created_at) : todayKey;
  const hasAnyPrimaryActivity = primaryTxns.length > 0;
  let currentStreak = 0;

  if (hasAnyPrimaryActivity || (profile.last_check_in_date && profile.last_check_in_date === todayKey)) {
    for (let i = dailyHistory.length - 1; i >= 0; i--) {
      const entry = dailyHistory[i];
      if (entry.date < accountStartKey) break;
      if (entry.isUnder) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  const moodTxns = primaryTxns.filter(
    (t) => t.type === 'expense' && isCurrentMonth(t.date) && t.is_mood_purchase
  );
  const moodPurchaseCount = moodTxns.length;
  const moodPurchaseTotal = moodTxns.reduce((sum, t) => sum + getPersonalAmount(t), 0);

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
    baseDailyBudget,
    todayDailyBudget,
    spentToday,
    remainingToday,
    todayPercentUsed,
    isOverspentToday,
    overspentTodayAmount,
    tomorrowDailyBudget,
    currentStreak,
    badDecisionsFund,
    moodPurchaseCount,
    moodPurchaseTotal,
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
