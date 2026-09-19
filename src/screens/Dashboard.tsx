import { useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { TrendingDown, TrendingUp, PiggyBank, Calendar, ChevronRight, Receipt } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { calculateBudgetSummary, calculateCategorySpending, getSpendingInsights } from '@/lib/budget';
import { formatMoney, formatMoneyShort } from '@/lib/currencies';
import { getGreeting, getCurrentMonthName } from '@/lib/format';
import { getCategoryIcon } from '@/lib/categories';
import { Card } from '@/components/ui/Card';

type DashboardProps = {
  onNavigate: (tab: 'activity' | 'budget' | 'goals') => void;
};

export function Dashboard({ onNavigate }: DashboardProps) {
  const { profile } = useAuth();
  const { transactions, recurring, categories, loading } = useWorkspaceData();

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions) : null),
    [profile, recurring, transactions]
  );

  const categorySpending = useMemo(
    () => calculateCategorySpending(categories, transactions),
    [categories, transactions]
  );

  const insights = useMemo(
    () => (summary ? getSpendingInsights(categorySpending, summary) : []),
    [categorySpending, summary]
  );

  const recentTxns = transactions.slice(0, 5);

  if (loading || !profile || !summary) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  const spentPercentage = summary.monthlyTotal > 0
    ? Math.min(100, (summary.spent / (summary.monthlyTotal - summary.protectedMoney - summary.committedMoney)) * 100)
    : 0;
  const overBudget = summary.spent > (summary.monthlyTotal - summary.protectedMoney - summary.committedMoney);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.greeting}>{getGreeting()},</Text>
        <Text style={styles.name}>{profile.display_name}</Text>
      </View>

      {/* Safe to Spend Hero Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroLabel}>Safe to Spend</Text>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{getCurrentMonthName()}</Text>
          </View>
        </View>
        <Text style={styles.heroAmount}>
          {formatMoney(summary.safeToSpend, profile.currency)}
        </Text>
        <View style={styles.heroMetaRow}>
          <View style={styles.heroMetaItem}>
            <Calendar size={14} color="#e0f2fe" />
            <Text style={styles.heroMetaText}>
              {formatMoney(Math.round(summary.dailySafeSpending), profile.currency)}/day
            </Text>
          </View>
          <Text style={styles.heroMetaDot}>•</Text>
          <Text style={styles.heroMetaText}>{summary.daysRemaining} days left</Text>
        </View>
      </View>

      {/* Financial Breakdown Grid */}
      <View style={styles.grid}>
        <MiniStat
          icon={<TrendingUp size={16} color="#38bdf8" />}
          label="Monthly"
          value={formatMoneyShort(summary.monthlyTotal, profile.currency)}
          color="#38bdf8"
          bg="#0c4a6e"
        />
        <MiniStat
          icon={<PiggyBank size={16} color="#34d399" />}
          label="Protected"
          value={formatMoneyShort(summary.protectedMoney, profile.currency)}
          color="#34d399"
          bg="#064e3b"
        />
        <MiniStat
          icon={<Calendar size={16} color="#fbbf24" />}
          label="Committed"
          value={formatMoneyShort(summary.committedMoney, profile.currency)}
          color="#fbbf24"
          bg="#78350f"
        />
        <MiniStat
          icon={<TrendingDown size={16} color={overBudget ? '#f87171' : '#94a3b8'} />}
          label="Spent"
          value={formatMoneyShort(summary.spent, profile.currency)}
          color={overBudget ? '#f87171' : '#94a3b8'}
          bg="#1e293b"
        />
      </View>

      {/* Monthly Progress */}
      <Card padding="md">
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>Monthly spending</Text>
          <Text style={styles.progressPercent}>{Math.round(spentPercentage)}%</Text>
        </View>
        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${spentPercentage}%` as `${number}%` },
              overBudget && { backgroundColor: '#ef4444' },
            ]}
          />
        </View>
        <View style={styles.progressFooter}>
          <Text style={styles.progressFooterText}>{formatMoney(summary.spent, profile.currency)} spent</Text>
          <Text style={styles.progressFooterText}>
            {formatMoney(Math.max(0, summary.monthlyTotal - summary.protectedMoney - summary.committedMoney - summary.spent), profile.currency)} left
          </Text>
        </View>
      </Card>

      {/* Insights */}
      {insights.length > 0 ? (
        <Card padding="md" style={styles.insightCard}>
          <Text style={styles.insightText}>💡 {insights[0]}</Text>
        </Card>
      ) : null}

      {/* Categories */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categories</Text>
          <Pressable onPress={() => onNavigate('budget')} style={styles.viewAllBtn}>
            <Text style={styles.viewAllText}>View all</Text>
            <ChevronRight size={14} color="#38bdf8" />
          </Pressable>
        </View>

        <View style={styles.categoriesList}>
          {categorySpending.slice(0, 4).map(({ category, spent, limit, percentage }) => {
            const Icon = getCategoryIcon(category.icon);
            const over = limit > 0 && spent > limit;
            return (
              <Card key={category.id} padding="sm" onPress={() => onNavigate('budget')} style={styles.categoryCard}>
                <View style={styles.categoryRow}>
                  <View style={[styles.categoryIconCircle, { backgroundColor: category.color + '25' }]}>
                    <Icon size={18} color={category.color} />
                  </View>
                  <View style={styles.categoryDetails}>
                    <View style={styles.categoryHeader}>
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={[styles.categoryAmount, over && styles.overBudgetAmount]}>
                        {formatMoney(spent, profile.currency)}
                        {limit > 0 ? ` / ${formatMoney(limit, profile.currency)}` : ''}
                      </Text>
                    </View>
                    {limit > 0 ? (
                      <View style={styles.catProgressTrack}>
                        <View
                          style={[
                            styles.catProgressFill,
                            { width: `${Math.min(100, percentage)}%` as `${number}%` },
                            { backgroundColor: over ? '#ef4444' : category.color },
                          ]}
                        />
                      </View>
                    ) : null}
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      </View>

      {/* Recent activity */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent activity</Text>
          <Pressable onPress={() => onNavigate('activity')} style={styles.viewAllBtn}>
            <Text style={styles.viewAllText}>View all</Text>
            <ChevronRight size={14} color="#38bdf8" />
          </Pressable>
        </View>

        <Card padding="none">
          {recentTxns.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No expenses yet. Tap + to log your first one.</Text>
            </View>
          ) : (
            recentTxns.map((txn, i) => {
              const Icon = txn.category ? getCategoryIcon(txn.category.icon) : Receipt;
              return (
                <View key={txn.id} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                  <View style={[styles.txnIconCircle, { backgroundColor: (txn.category?.color || '#38bdf8') + '25' }]}>
                    <Icon size={18} color={txn.category?.color || '#38bdf8'} />
                  </View>
                  <View style={styles.txnDetails}>
                    <Text style={styles.txnTitle} numberOfLines={1}>
                      {txn.merchant || txn.description || 'Expense'}
                    </Text>
                    <Text style={styles.txnMeta}>
                      {txn.category?.name ?? 'Uncategorized'} • {new Date(txn.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                  </View>
                  <Text style={styles.txnAmount}>
                    -{formatMoney(txn.amount, profile.currency)}
                  </Text>
                </View>
              );
            })
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

function MiniStat({ icon, label, value, color, bg }: { icon: React.ReactNode; label: string; value: string; color: string; bg: string }) {
  return (
    <Card padding="sm" style={styles.gridItem}>
      <View style={styles.statHeader}>
        <View style={[styles.statIconCircle, { backgroundColor: bg }]}>
          {icon}
        </View>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  header: {
    marginBottom: 4,
  },
  greeting: {
    fontSize: 14,
    color: '#94a3b8',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  heroCard: {
    backgroundColor: '#0284c7',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e0f2fe',
  },
  heroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  heroAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  heroMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 13,
    color: '#e0f2fe',
  },
  heroMetaDot: {
    color: '#bae6fd',
    marginHorizontal: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    width: '48%',
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#94a3b8',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#334155',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 4,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressFooterText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  insightCard: {
    backgroundColor: '#451a03',
    borderColor: '#78350f',
  },
  insightText: {
    fontSize: 13,
    color: '#fef3c7',
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#38bdf8',
  },
  categoriesList: {
    gap: 8,
  },
  categoryCard: {
    marginBottom: 0,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryDetails: {
    flex: 1,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  categoryAmount: {
    fontSize: 12,
    color: '#94a3b8',
  },
  overBudgetAmount: {
    color: '#ef4444',
    fontWeight: '600',
  },
  catProgressTrack: {
    height: 6,
    backgroundColor: '#334155',
    borderRadius: 3,
    overflow: 'hidden',
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  txnBorder: {
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  txnIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnDetails: {
    flex: 1,
  },
  txnTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  txnMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  txnAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
});
