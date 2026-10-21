import { useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { TrendingDown, TrendingUp, PiggyBank, Calendar, ChevronRight, Receipt, User as UserIcon, ArrowDownLeft, Users } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { calculateBudgetSummary, calculateCategorySpending, getSpendingInsights } from '@/lib/budget';
import { formatMoney, formatMoneyShort } from '@/lib/currencies';
import { getGreeting, getCurrentMonthName } from '@/lib/format';
import { getCategoryIcon } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { DashboardSkeleton } from '@/components/skeletons/DashboardSkeleton';

type DashboardProps = {
  onNavigate: (tab: 'activity' | 'budget' | 'goals' | 'profile') => void;
};

export function Dashboard({ onNavigate }: DashboardProps) {
  const { profile } = useAuth();
  const { transactions, recurring, categories, debts, loading } = useWorkspaceData();

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions, debts) : null),
    [profile, recurring, transactions, debts]
  );

  const activeDebts = useMemo(() => debts.filter((d) => d.status !== 'settled'), [debts]);
  const lentTotal = useMemo(
    () => activeDebts.filter((d) => d.type === 'lent').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0),
    [activeDebts]
  );
  const borrowedTotal = useMemo(
    () => activeDebts.filter((d) => d.type === 'borrowed').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0),
    [activeDebts]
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
    return <DashboardSkeleton />;
  }

  const spentPercentage = summary.monthlyTotal > 0
    ? Math.min(100, (summary.spent / (summary.monthlyTotal - summary.protectedMoney - summary.committedMoney)) * 100)
    : 0;
  const overBudget = summary.spent > (summary.monthlyTotal - summary.protectedMoney - summary.committedMoney);

  // Extract initials for iOS style profile avatar
  const initials = profile.display_name
    ? profile.display_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U';

  const avatarBg = (profile.photo_url && profile.photo_url.startsWith('#'))
    ? profile.photo_url
    : '#007AFF';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Profile Icon beside Greeting */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.name}>{profile.display_name}</Text>
          </View>
          <Pressable
            onPress={() => onNavigate('profile')}
            style={({ pressed }) => [
              styles.profileAvatar,
              { backgroundColor: avatarBg, shadowColor: avatarBg },
              pressed && styles.profileAvatarPressed,
            ]}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </Pressable>
        </View>

        {/* Safe to Spend Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroLabel}>
                {summary.isSalaryCredited ? 'Safe to Spend' : 'Safe to Spend (Pre-Salary)'}
              </Text>
              <Text style={styles.heroBalanceText}>
                Balance in hand: {formatMoney(summary.currentBalance, profile.currency)}
              </Text>
            </View>
            <View style={[styles.heroBadge, !summary.isSalaryCredited && styles.heroBadgePending]}>
              <Text style={styles.heroBadgeText}>
                {summary.isSalaryCredited
                  ? getCurrentMonthName()
                  : `Salary in ${summary.daysUntilSalary}d`}
              </Text>
            </View>
          </View>
          <Text style={styles.heroAmount}>
            {formatMoney(summary.safeToSpend, profile.currency)}
          </Text>
          {!summary.isSalaryCredited ? (
            <View style={styles.heroSalaryNotice}>
              <Calendar size={13} color="#EAF3FF" />
              <Text style={styles.heroSalaryNoticeText}>
                Salary of {formatMoney(summary.salaryAmount, profile.currency)} arrives on the {summary.salaryDay === 1 ? '1st' : `${summary.salaryDay}th`}
              </Text>
            </View>
          ) : summary.rolloverAmount && summary.rolloverAmount > 0 ? (
            <View style={styles.heroRolloverBadge}>
              <Text style={styles.heroRolloverText}>
                +{formatMoney(summary.rolloverAmount, profile.currency)} surplus rolled over
              </Text>
            </View>
          ) : null}
          <View style={styles.heroMetaRow}>
            <View style={styles.heroMetaItem}>
              <Calendar size={14} color="#EAF3FF" />
              <Text style={styles.heroMetaText}>
                {formatMoney(Math.round(summary.dailySafeSpending), profile.currency)}/day {!summary.isSalaryCredited ? 'till salary' : ''}
              </Text>
            </View>
            <Text style={styles.heroMetaDot}>•</Text>
            <Text style={styles.heroMetaText}>
              {!summary.isSalaryCredited
                ? `${summary.daysUntilSalary} days until payday`
                : `${summary.daysRemaining} days left`}
            </Text>
          </View>
        </View>

        {/* Financial Breakdown Grid */}
        <View style={styles.grid}>
          <MiniStat
            icon={<TrendingUp size={16} color="#007AFF" />}
            label="Monthly"
            value={formatMoneyShort(summary.monthlyTotal, profile.currency)}
            color="#007AFF"
            bg="#EAF3FF"
          />
          <MiniStat
            icon={<PiggyBank size={16} color="#34C759" />}
            label="Protected"
            value={formatMoneyShort(summary.protectedMoney, profile.currency)}
            color="#34C759"
            bg="#E7F9ED"
          />
          <MiniStat
            icon={<Calendar size={16} color="#FF9500" />}
            label="Committed"
            value={formatMoneyShort(summary.committedMoney, profile.currency)}
            color="#FF9500"
            bg="#FFF3E0"
          />
          <MiniStat
            icon={<TrendingDown size={16} color={overBudget ? '#FF3B30' : '#8E8E93'} />}
            label="Spent"
            value={formatMoneyShort(summary.spent, profile.currency)}
            color={overBudget ? '#FF3B30' : '#1C1C1E'}
            bg="#F2F2F7"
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
                overBudget && { backgroundColor: '#FF3B30' },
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
              <ChevronRight size={14} color="#007AFF" />
            </Pressable>
          </View>

          <View style={styles.categoriesList}>
            {categorySpending.slice(0, 4).map(({ category, spent, limit, percentage }) => {
              const Icon = getCategoryIcon(category.icon);
              const over = limit > 0 && spent > limit;
              return (
                <Card key={category.id} padding="sm" onPress={() => onNavigate('budget')} style={styles.categoryCard}>
                  <View style={styles.categoryRow}>
                    <View style={[styles.categoryIconCircle, { backgroundColor: category.color + '20' }]}>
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
                              { backgroundColor: over ? '#FF3B30' : category.color },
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

        {/* Friends & Family Dues Card (from Split / Lend / Borrow) */}
        {activeDebts.length > 0 ? (
          <Card padding="md" onPress={() => onNavigate('budget')} style={styles.duesCard}>
            <View style={styles.duesRow}>
              <View style={styles.duesIconCircle}>
                <Users size={18} color="#5856D6" />
              </View>
              <View style={styles.duesInfoCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.duesTitle}>Peer Debts & Dues</Text>
                  <View style={styles.duesBadge}>
                    <Text style={styles.duesBadgeText}>{activeDebts.length} active</Text>
                  </View>
                </View>
                <Text style={styles.duesSub} numberOfLines={1}>
                  {lentTotal > 0 ? `Owed to you: ${formatMoney(lentTotal, profile.currency)}` : ''}
                  {lentTotal > 0 && borrowedTotal > 0 ? ' • ' : ''}
                  {borrowedTotal > 0 ? `You owe: ${formatMoney(borrowedTotal, profile.currency)}` : ''}
                </Text>
              </View>
              <ChevronRight size={18} color="#8E8E93" />
            </View>
          </Card>
        ) : null}

        {/* Recent activity */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable onPress={() => onNavigate('activity')} style={styles.viewAllBtn}>
              <Text style={styles.viewAllText}>View all</Text>
              <ChevronRight size={14} color="#007AFF" />
            </Pressable>
          </View>

          <Card padding="none">
            {recentTxns.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No transactions yet. Tap + to log your first one.</Text>
              </View>
            ) : (
              recentTxns.map((txn, i) => {
                const isIncome = txn.type === 'income';
                const Icon = txn.category
                  ? getCategoryIcon(txn.category.icon)
                  : isIncome
                  ? ArrowDownLeft
                  : txn.is_split
                  ? Users
                  : Receipt;
                const iconColor = txn.category?.color || (isIncome ? '#34C759' : txn.is_split ? '#5856D6' : '#007AFF');
                return (
                  <View key={txn.id} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                    <View style={[styles.txnIconCircle, { backgroundColor: iconColor + '20' }]}>
                      <Icon size={18} color={iconColor} />
                    </View>
                    <View style={styles.txnDetails}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.txnTitle} numberOfLines={1}>
                          {txn.merchant || txn.description || (isIncome ? 'Income' : 'Expense')}
                        </Text>
                        {txn.is_split ? (
                          <View style={styles.splitBadge}>
                            <Text style={styles.splitBadgeText}>Split</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.txnMeta}>
                        {txn.is_split && txn.user_share != null
                          ? `Your share: ${formatMoney(txn.user_share, profile.currency)} • `
                          : ''}
                        {txn.category?.name ?? (isIncome ? 'Income' : 'General')} • {new Date(txn.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                    <Text style={[styles.txnAmount, isIncome && styles.incomeText]}>
                      {isIncome ? '+' : '-'}{formatMoney(txn.amount, profile.currency)}
                    </Text>
                  </View>
                );
              })
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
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
    backgroundColor: '#F2F2F7',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 14,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
  },
  loadingText: {
    color: '#8E8E93',
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 13,
    color: '#8E8E93',
    fontWeight: '500',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  profileAvatarPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#007AFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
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
    color: '#EAF3FF',
  },
  heroBalanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  heroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroBadgePending: {
    backgroundColor: 'rgba(255, 149, 0, 0.35)',
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroSalaryNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 6,
    marginBottom: 4,
  },
  heroSalaryNoticeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#EAF3FF',
  },
  heroAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  heroRolloverBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginTop: 6,
    marginBottom: 4,
  },
  heroRolloverText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EAF3FF',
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
    color: '#EAF3FF',
    fontWeight: '500',
  },
  heroMetaDot: {
    color: '#B8D9FF',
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
    color: '#8E8E93',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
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
    color: '#1C1C1E',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#E5E5EA',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressFooterText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  insightCard: {
    backgroundColor: '#FFF9E6',
    borderColor: '#FFE082',
  },
  insightText: {
    fontSize: 13,
    color: '#7A5200',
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
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#007AFF',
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
    color: '#1C1C1E',
  },
  categoryAmount: {
    fontSize: 12,
    color: '#8E8E93',
  },
  overBudgetAmount: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  catProgressTrack: {
    height: 6,
    backgroundColor: '#E5E5EA',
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
    color: '#8E8E93',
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
    borderTopColor: '#E5E5EA',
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
    color: '#1C1C1E',
  },
  txnMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  txnAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  incomeText: {
    color: '#34C759',
  },
  splitBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#F5F5FF',
    borderWidth: 1,
    borderColor: '#D8D6FF',
  },
  splitBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#5856D6',
  },
  duesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  duesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  duesIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F5F5FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duesInfoCol: {
    flex: 1,
  },
  duesTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  duesBadge: {
    backgroundColor: '#EAF3FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  duesBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#007AFF',
  },
  duesSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
    fontWeight: '500',
  },
});
