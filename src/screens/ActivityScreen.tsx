import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Search, Receipt, Trash2 } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { formatMoney } from '@/lib/currencies';
import { formatRelativeDate } from '@/lib/format';
import { getCategoryIcon } from '@/lib/categories';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { Transaction } from '@/types';

type FilterType = 'all' | 'expense' | 'income';

export function ActivityScreen() {
  const { profile, user } = useAuth();
  const { transactions, categories, refreshTransactions } = useWorkspaceData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let result = transactions;
    if (filter !== 'all') result = result.filter((t) => t.type === filter);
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

  const grouped = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    filtered.forEach((t) => {
      const key = formatRelativeDate(t.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return Object.entries(groups);
  }, [filtered]);

  async function handleDelete(id: string) {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'transactions', id));
    refreshTransactions();
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Activity</Text>

      <Input
        placeholder="Search transactions..."
        value={search}
        onChangeText={setSearch}
        leftIcon={<Search size={18} color="#64748b" />}
      />

      {/* Filter pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
        <FilterPill active={filter === 'all'} onClick={() => setFilter('all')}>All</FilterPill>
        <FilterPill active={filter === 'expense'} onClick={() => setFilter('expense')}>Expenses</FilterPill>
        <FilterPill active={filter === 'income'} onClick={() => setFilter('income')}>Income</FilterPill>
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
          <Receipt size={36} color="#64748b" />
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
                  const Icon = txn.category ? getCategoryIcon(txn.category.icon) : Receipt;
                  const isIncome = txn.type === 'income';
                  return (
                    <View key={txn.id} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                      <View style={[styles.txnIconCircle, { backgroundColor: (txn.category?.color || '#38bdf8') + '25' }]}>
                        <Icon size={18} color={txn.category?.color || '#38bdf8'} />
                      </View>
                      <View style={styles.txnDetails}>
                        <Text style={styles.txnTitle} numberOfLines={1}>
                          {txn.merchant || txn.description || (isIncome ? 'Income' : 'Expense')}
                        </Text>
                        <Text style={styles.txnMeta}>
                          {txn.category?.name ?? 'Uncategorized'}
                          {txn.payment_method ? ` • ${txn.payment_method.toUpperCase()}` : ''}
                        </Text>
                      </View>
                      <View style={styles.txnRight}>
                        <Text style={[styles.txnAmount, isIncome && styles.incomeText]}>
                          {isIncome ? '+' : '-'}{formatMoney(txn.amount, profile?.currency ?? 'USD')}
                        </Text>
                        <Pressable onPress={() => handleDelete(txn.id)} style={styles.deleteBtn}>
                          <Trash2 size={16} color="#ef4444" />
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
    backgroundColor: '#0f172a',
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  pillActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#94a3b8',
  },
  pillTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  groupsList: {
    gap: 16,
  },
  groupItem: {
    gap: 6,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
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
  txnRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  txnAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
  incomeText: {
    color: '#34d399',
  },
  deleteBtn: {
    padding: 4,
  },
});
