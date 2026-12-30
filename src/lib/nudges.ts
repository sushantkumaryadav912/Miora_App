import type { BudgetSummary, Category, Transaction } from '@/types';
import { getDateKey, getPersonalAmount, getTxnDateKey } from './budget';
import { formatMoney } from './currencies';

export type SmartNudge = {
  id: string;
  kind: 'alert' | 'habit' | 'positive' | 'info';
  message: string;
};

function getDaysAgoKey(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getDateKey(d);
}

/**
 * Generates deterministic, offline smart nudges from recent transaction history.
 */
export function generateSmartNudges(
  summary: BudgetSummary,
  transactions: Transaction[],
  categories: Category[],
  currency: string
): SmartNudge[] {
  const nudges: SmartNudge[] = [];
  const last7Keys = new Set(Array.from({ length: 7 }, (_, i) => getDaysAgoKey(i)));
  const todayKey = getDateKey(new Date());

  const recentExpenses = transactions.filter(
    (t) => t.type === 'expense' && last7Keys.has(getTxnDateKey(t.date))
  );

  // 1. Overspend & dynamic recalculation nudge
  if (summary.isOverspentToday) {
    const daysAfter = Math.max(
      0,
      (summary.isSalaryCredited
        ? summary.daysRemaining
        : summary.daysUntilSalary || summary.daysRemaining) - 1
    );
    const adjusted = daysAfter > 0
      ? ` Daily budget adjusted to ${formatMoney(summary.tomorrowDailyBudget, currency)}/day for the next ${daysAfter}d.`
      : '';
    nudges.push({
      id: 'overspent-today',
      kind: 'alert',
      message: `Overspent today by ${formatMoney(summary.overspentTodayAmount, currency)}.${adjusted}`,
    });
  }

  // 2. Impulse / mood purchase summary (last 7 days)
  const weekMood = recentExpenses.filter((t) => t.is_mood_purchase);
  if (weekMood.length >= 2) {
    const total = weekMood.reduce((s, t) => s + getPersonalAmount(t), 0);
    nudges.push({
      id: 'mood-purchases-week',
      kind: 'habit',
      message: `${weekMood.length} mood purchases in the last 7 days totaled ${formatMoney(total, currency)}.`,
    });
  }

  // 3. Repeated merchant habit nudge (same merchant on 3+ transactions in 7 days)
  const merchantStats = new Map<string, { display: string; count: number; total: number; days: Set<string> }>();
  recentExpenses.forEach((t) => {
    const raw = (t.merchant || '').trim();
    if (!raw) return;
    const key = raw.toLowerCase();
    const existing = merchantStats.get(key) ?? { display: raw, count: 0, total: 0, days: new Set<string>() };
    existing.count += 1;
    existing.total += getPersonalAmount(t);
    existing.days.add(getTxnDateKey(t.date));
    merchantStats.set(key, existing);
  });

  const topRepeat = Array.from(merchantStats.values())
    .filter((m) => m.days.size >= 3 || m.count >= 4)
    .sort((a, b) => b.total - a.total)[0];

  if (topRepeat) {
    nudges.push({
      id: `repeat-${topRepeat.display.toLowerCase()}`,
      kind: 'habit',
      message: `You spent ${formatMoney(topRepeat.total, currency)} at ${topRepeat.display} across ${topRepeat.days.size} days this week.`,
    });
  }

  // 4. Daily spend spike vs 7-day average
  const past6Total = recentExpenses
    .filter((t) => getTxnDateKey(t.date) !== todayKey)
    .reduce((s, t) => s + getPersonalAmount(t), 0);
  const avgDaily = past6Total / 6;
  if (avgDaily > 0 && summary.spentToday > avgDaily * 1.3 && summary.spentToday > summary.todayDailyBudget * 0.5) {
    nudges.push({
      id: 'spend-spike',
      kind: 'alert',
      message: `Today's spend (${formatMoney(summary.spentToday, currency)}) is above your recent daily average of ${formatMoney(avgDaily, currency)}.`,
    });
  }

  // 5. Category over monthly budget
  const catTotals = new Map<string, number>();
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      if (!t.category_id) return;
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (!getTxnDateKey(t.date).startsWith(ym)) return;
      catTotals.set(t.category_id, (catTotals.get(t.category_id) || 0) + getPersonalAmount(t));
    });

  const overCat = categories
    .filter((c) => c.budget_limit > 0 && (catTotals.get(c.id) || 0) > c.budget_limit)
    .sort((a, b) => ((catTotals.get(b.id) || 0) - b.budget_limit) - ((catTotals.get(a.id) || 0) - a.budget_limit))[0];

  if (overCat) {
    const overBy = (catTotals.get(overCat.id) || 0) - overCat.budget_limit;
    nudges.push({
      id: `over-cat-${overCat.id}`,
      kind: 'alert',
      message: `${overCat.name} is ${formatMoney(overBy, currency)} over its monthly limit.`,
    });
  }

  // 6. Positive streak reinforcement
  if (summary.currentStreak >= 3 && !summary.isOverspentToday) {
    nudges.push({
      id: 'streak-good',
      kind: 'positive',
      message: `${summary.currentStreak} days in a row within your daily budget.`,
    });
  }

  // Fallback informational nudge
  if (nudges.length === 0) {
    nudges.push({
      id: 'daily-remaining',
      kind: 'info',
      message: `You have ${formatMoney(Math.max(0, summary.remainingToday), currency)} left in today's daily budget.`,
    });
  }

  return nudges.slice(0, 3);
}
