import type { BudgetSummary, Category, Transaction } from '@/types';
import { getDateKey, getPersonalAmount, getTxnDateKey } from './budget';
import { formatMoney } from './currencies';

export type ReportCategoryItem = {
  id: string;
  name: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
};

export type DailyReport = {
  dateKey: string;
  dailyBudget: number;
  spent: number;
  delta: number; // positive = saved, negative = overspent
  isOverspent: boolean;
  tomorrowDailyBudget: number;
  daysRemainingAfterToday: number;
  verdict: string;
  topLeak: { name: string; amount: number; percentage: number } | null;
  categories: ReportCategoryItem[];
  moodCount: number;
  moodTotal: number;
  transactionCount: number;
  streak: number;
};

export function buildDailyReport(
  summary: BudgetSummary,
  transactions: Transaction[],
  categories: Category[],
  currency: string,
  targetDateKey: string = getDateKey(new Date())
): DailyReport {
  const dayExpenses = transactions.filter(
    (t) => t.type === 'expense' && getTxnDateKey(t.date) === targetDateKey
  );

  const spent = dayExpenses.reduce((sum, t) => sum + getPersonalAmount(t), 0);
  const dailyBudget = summary.todayDailyBudget;
  const delta = dailyBudget - spent;
  const isOverspent = spent > dailyBudget + 0.01;
  const daysAfter = Math.max(
    0,
    (summary.isSalaryCredited
      ? summary.daysRemaining
      : summary.daysUntilSalary || summary.daysRemaining) - 1
  );

  const catLookup = new Map(categories.map((c) => [c.id, c]));
  const bucketMap = new Map<string, { id: string; name: string; color: string; amount: number; count: number }>();

  dayExpenses.forEach((t) => {
    const cat = t.category_id ? catLookup.get(t.category_id) : undefined;
    const key = cat ? cat.id : 'uncategorized';
    const existing = bucketMap.get(key) ?? {
      id: key,
      name: cat ? cat.name : 'Other',
      color: cat ? cat.color : '#8E8E93',
      amount: 0,
      count: 0,
    };
    existing.amount += getPersonalAmount(t);
    existing.count += 1;
    bucketMap.set(key, existing);
  });

  const sortedCategories: ReportCategoryItem[] = Array.from(bucketMap.values())
    .map((item) => ({
      ...item,
      percentage: spent > 0 ? Math.round((item.amount / spent) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topLeak = sortedCategories.length > 0
    ? {
        name: sortedCategories[0].name,
        amount: sortedCategories[0].amount,
        percentage: sortedCategories[0].percentage,
      }
    : null;

  const moodExpenses = dayExpenses.filter((t) => t.is_mood_purchase);
  const moodCount = moodExpenses.length;
  const moodTotal = moodExpenses.reduce((sum, t) => sum + getPersonalAmount(t), 0);

  let verdict: string;
  if (dayExpenses.length === 0) {
    verdict = `No expenses logged today. Your daily budget was ${formatMoney(dailyBudget, currency)}.`;
  } else if (isOverspent) {
    verdict = `Daily budget was ${formatMoney(dailyBudget, currency)}. You spent ${formatMoney(spent, currency)} (overspent by ${formatMoney(Math.abs(delta), currency)}).`;
  } else {
    verdict = `Daily budget was ${formatMoney(dailyBudget, currency)}. You spent ${formatMoney(spent, currency)} and stayed under by ${formatMoney(delta, currency)}.`;
  }

  return {
    dateKey: targetDateKey,
    dailyBudget,
    spent,
    delta,
    isOverspent,
    tomorrowDailyBudget: summary.tomorrowDailyBudget,
    daysRemainingAfterToday: daysAfter,
    verdict,
    topLeak,
    categories: sortedCategories,
    moodCount,
    moodTotal,
    transactionCount: dayExpenses.length,
    streak: summary.currentStreak,
  };
}

export function buildNightlyNotificationContent(
  report: DailyReport,
  currency: string
): { title: string; body: string } {
  if (report.transactionCount === 0) {
    return {
      title: '11 PM Daily Check-In',
      body: `No expenses logged today. Tap to log anything you spent or review your ${formatMoney(report.dailyBudget, currency)} budget.`,
    };
  }

  if (report.isOverspent) {
    const overBy = formatMoney(Math.abs(report.delta), currency);
    const nextCap = report.daysRemainingAfterToday > 0
      ? ` New cap: ${formatMoney(report.tomorrowDailyBudget, currency)}/day.`
      : '';
    const leak = report.topLeak ? ` Top leak: ${report.topLeak.name} (${report.topLeak.percentage}%).` : '';
    return {
      title: `Daily Report: Overspent by ${overBy}`,
      body: `Spent ${formatMoney(report.spent, currency)} of ${formatMoney(report.dailyBudget, currency)}.${leak}${nextCap}`,
    };
  }

  const saved = formatMoney(report.delta, currency);
  const leak = report.topLeak ? ` Top category: ${report.topLeak.name} (${report.topLeak.percentage}%).` : '';
  return {
    title: `Daily Report: Under by ${saved}`,
    body: `Spent ${formatMoney(report.spent, currency)} of ${formatMoney(report.dailyBudget, currency)}.${leak}`,
  };
}
