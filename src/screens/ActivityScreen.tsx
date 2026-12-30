import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, Platform, StyleSheet, type ViewStyle } from 'react-native';
import { Search, Receipt, Trash2, ArrowDownLeft, Users, Wallet } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { formatMoney } from '@/lib/currencies';
import { formatRelativeDate } from '@/lib/format';
import { getCategoryIcon } from '@/lib/categories';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ActivitySkeleton } from '@/components/skeletons/ActivitySkeleton';
import type { Transaction } from '@/types';

type FilterType = 'all' | 'expense' | 'income' | 'split' | 'peer';

export function ActivityScreen() {
  const { profile, user } = useAuth();
  const { transactions, categories, refreshTransactions, loading } = useWorkspaceData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let result = transactions;
    if (filter === 'expense') result = result.filter((t) => t.type === 'expense');
    if (filter === 'income') result = result.filter((t) => t.type === 'income');
    if (filter === 'split') result = result.filter((t) => t.is_split);
    if (filter === 'peer') {
      result = result.filter((t) =>
        t.merchant?.toLowerCase().startsWith('lent to') ||
        t.merchant?.toLowerCase().startsWith('borrowed from') ||
        t.description?.toLowerCase().includes('peer') ||
        t.notes?.toLowerCase().includes('split bill')
      );
    }
    if (activeCategory) result = result.filter((t) => t.category_id === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((t) =>
        t.merchant?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.notes?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [transactions, filter, activeCategory, search]);

  const summaryTotals = useMemo(() => {
    const primaryCurrency = profile?.currency ?? 'USD';
    let spent = 0;
    let income = 0;
    let count = 0;
    filtered.forEach((t) => {
      if ((t.currency || primaryCurrency) !== primaryCurrency) return;
      count += 1;
      const amt = t.is_split && typeof t.user_share === 'number' ? t.user_share : t.amount;
      if (t.type === 'expense') spent += amt;
      if (t.type === 'income') income += amt;
    });
    return { spent, income, count, currency: primaryCurrency };
  }, [filtered, profile?.currency]);

  const grouped = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    filtered.forEach((t) => {
      const key = formatRelativeDate(t.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return Object.entries(groups);
  }, [filtered]);

  if (loading) {
    return <ActivitySkeleton />;
  }

  async function handleDelete(id: string) {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'transactions', id));
    refreshTransactions();
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Activity</Text>

        {/* Primary Number Hero Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>
            {filter === 'income' ? 'Total income' : 'Total spent'}
          </Text>
          <Text style={styles.heroAmount}>
            {formatMoney(
              filter === 'income' ? summaryTotals.income : summaryTotals.spent,
              summaryTotals.currency
            )}
          </Text>
          <Text style={styles.heroMeta}>
            {summaryTotals.count} {summaryTotals.count === 1 ? 'transaction' : 'transactions'}
            {filter !== 'income' && summaryTotals.income > 0
              ? ` · +${formatMoney(summaryTotals.income, summaryTotals.currency)} in`
              : ''}
          </Text>
        </View>

        <Input
          placeholder="Search transactions..."
          value={search}
          onChangeText={setSearch}
          leftIcon={<Search size={18} color="#8E8E93" />}
        />

        {/* Filter pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
          <FilterPill active={filter === 'all'} onClick={() => setFilter('all')}>All</FilterPill>
          <FilterPill active={filter === 'expense'} onClick={() => setFilter('expense')}>Expenses</FilterPill>
          <FilterPill active={filter === 'income'} onClick={() => setFilter('income')}>Income</FilterPill>
          <FilterPill active={filter === 'split'} onClick={() => setFilter('split')}>Split Bills</FilterPill>
          <FilterPill active={filter === 'peer'} onClick={() => setFilter('peer')}>Lend / Borrow</FilterPill>
          {categories.map((cat) => (
            <FilterPill
              key={cat.id}
              active={activeCategory === cat.id}
              onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
            >
              {cat.name}
            </FilterPill>
          ))}
        </ScrollView>

        {filtered.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Receipt size={36} color="#8E8E93" />
            <Text style={styles.emptyTitle}>No transactions found</Text>
            <Text style={styles.emptySubtitle}>Try adjusting filters or log a new expense with +.</Text>
          </View>
        ) : (
          <View style={styles.groupsList}>
            {grouped.map(([dateLabel, items]) => (
              <View key={dateLabel} style={styles.groupItem}>
                <Text style={styles.dateLabel}>{dateLabel}</Text>
                <Card padding="none">
                  {items.map((txn, i) => {
                    const isIncome = txn.type === 'income';
                    const isLent = txn.merchant?.toLowerCase().startsWith('lent to');
                    const isBorrowed = txn.merchant?.toLowerCase().startsWith('borrowed from');
                    const Icon = txn.category
                      ? getCategoryIcon(txn.category.icon)
                      : isIncome
                      ? ArrowDownLeft
                      : txn.is_split
                      ? Users
                      : isLent || isBorrowed
                      ? Wallet
                      : Receipt;
                    const iconColor = txn.category?.color || (isIncome ? '#34C759' : txn.is_split ? '#5856D6' : isLent ? '#34C759' : isBorrowed ? '#FF3B30' : '#007AFF');
                    return (
                      <View key={txn.id} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                        <View style={[styles.txnIconCircle, { backgroundColor: iconColor + '20' }]}>
                          <Icon size={18} color={iconColor} />
                        </View>
                        <View style={styles.txnDetails}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <Text style={styles.txnTitle} numberOfLines={1}>
                              {txn.merchant || txn.description || (isIncome ? 'Income' : 'Expense')}
                            </Text>
                            {txn.is_split ? (
                              <View style={styles.splitBadge}>
                                <Text style={styles.splitBadgeText}>Split</Text>
                              </View>
                            ) : null}
                            {isLent ? (
                              <View style={styles.lentBadge}>
                                <Text style={styles.lentBadgeText}>Lent</Text>
                              </View>
                            ) : null}
                            {isBorrowed ? (
                              <View style={styles.borrowedBadge}>
                                <Text style={styles.borrowedBadgeText}>Borrowed</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.txnMeta}>
                            {txn.is_split && txn.user_share != null
                              ? `Your share: ${formatMoney(txn.user_share, profile?.currency ?? 'USD')} • `
                              : ''}
                            {txn.category?.name ?? (isIncome ? 'Income' : isLent || isBorrowed ? 'Peer Debt' : 'General')}
                            {txn.payment_method ? ` • ${txn.payment_method.toUpperCase()}` : ''}
                          </Text>
                          {txn.split_shares && txn.split_shares.length > 0 ? (
                            <Text style={styles.splitFriendsText} numberOfLines={1}>
                              👥 Split with: {txn.split_shares.map((s) => `${s.person_name} (${formatMoney(s.amount, profile?.currency ?? 'USD')})`).join(', ')}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.txnRight}>
                          <Text style={[styles.txnAmount, isIncome && styles.incomeText]}>
                            {isIncome ? '+' : '-'}{formatMoney(txn.amount, profile?.currency ?? 'USD')}
                          </Text>
                          <Pressable onPress={() => handleDelete(txn.id)} style={styles.deleteBtn}>
                            <Trash2 size={16} color="#FF3B30" />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </Card>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onClick}
      style={[styles.pill, active && styles.pillActive]}
    >
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  heroCard: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(0, 122, 255, 0.88)' : '#007AFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.35)' : '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        } as ViewStyle)
      : {}),
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  heroAmount: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    marginTop: 4,
  },
  heroMeta: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 4,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  pillActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  groupsList: {
    gap: 16,
  },
  groupItem: {
    gap: 8,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 4,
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
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  txnMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  txnRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  txnAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  incomeText: {
    color: '#34C759',
  },
  deleteBtn: {
    padding: 8,
  },
  splitBadge: {
    backgroundColor: '#F5F5FF',
    borderWidth: 1,
    borderColor: '#D8D6FF',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  splitBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5856D6',
  },
  lentBadge: {
    backgroundColor: '#E7F9ED',
    borderWidth: 1,
    borderColor: '#C3EED0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  lentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34C759',
  },
  borrowedBadge: {
    backgroundColor: '#FFECEB',
    borderWidth: 1,
    borderColor: '#FFD3D0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  borrowedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF3B30',
  },
  splitFriendsText: {
    fontSize: 12,
    color: '#5856D6',
    marginTop: 4,
    fontWeight: '500',
  },
});
