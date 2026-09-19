import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Plus, Calendar, Pause, Play, Trash2 } from 'lucide-react-native';
import { updateDoc, deleteDoc, addDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { userCollection, db } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { calculateBudgetSummary, calculateCategorySpending } from '@/lib/budget';
import { getCategoryIcon, CATEGORY_ICONS, CATEGORY_COLORS } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import type { Category, RecurringExpense } from '@/types';

export function BudgetScreen() {
  const { profile, user } = useAuth();
  const { categories, transactions, recurring, refreshCategories, refreshRecurring } = useWorkspaceData();
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [showAddCat, setShowAddCat] = useState(false);
  const [showAddRecurring, setShowAddRecurring] = useState(false);

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions) : null),
    [profile, recurring, transactions]
  );

  const categorySpending = useMemo(
    () => calculateCategorySpending(categories, transactions),
    [categories, transactions]
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Budget</Text>

      {/* Overview */}
      {summary && profile ? (
        <Card padding="lg" style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Monthly breakdown</Text>
          <View style={styles.rowsContainer}>
            <BudgetRow label="Monthly income" value={formatMoney(summary.monthlyTotal, profile.currency)} />
            <BudgetRow label="Protected (savings)" value={formatMoney(summary.protectedMoney, profile.currency)} color="#34d399" />
            <BudgetRow label="Committed (recurring)" value={formatMoney(summary.committedMoney, profile.currency)} color="#fbbf24" />
            <BudgetRow label="Spent this month" value={formatMoney(summary.spent, profile.currency)} color="#f87171" />
            <View style={styles.divider} />
            <BudgetRow label="Safe to spend" value={formatMoney(summary.safeToSpend, profile.currency)} bold color="#38bdf8" />
          </View>
        </Card>
      ) : null}

      {/* Categories */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categories</Text>
          <Button size="sm" variant="secondary" onPress={() => setShowAddCat(true)}>
            + Add
          </Button>
        </View>

        <View style={styles.listContainer}>
          {categorySpending.length === 0 ? (
            <Card padding="md">
              <Text style={styles.emptyText}>No categories yet. Tap + Add to create one.</Text>
            </Card>
          ) : (
            categorySpending.map(({ category, spent, limit, percentage }) => {
              const Icon = getCategoryIcon(category.icon);
              const over = limit > 0 && spent > limit;
              return (
                <Card key={category.id} padding="sm" onPress={() => setEditingCat(category)}>
                  <View style={styles.categoryRow}>
                    <View style={[styles.categoryIconCircle, { backgroundColor: category.color + '25' }]}>
                      <Icon size={18} color={category.color} />
                    </View>
                    <View style={styles.categoryDetails}>
                      <View style={styles.categoryHeader}>
                        <Text style={styles.categoryName}>{category.name}</Text>
                        <Text style={[styles.categoryAmount, over && styles.overBudgetAmount]}>
                          {formatMoney(spent, profile?.currency ?? 'USD')}
                          {limit > 0 ? ` / ${formatMoney(limit, profile?.currency ?? 'USD')}` : ''}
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
            })
          )}
        </View>
      </View>

      {/* Recurring Expenses */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recurring expenses</Text>
          <Button size="sm" variant="secondary" onPress={() => setShowAddRecurring(true)}>
            + Add
          </Button>
        </View>

        {recurring.length === 0 ? (
          <Card padding="md">
            <Text style={styles.emptyText}>No recurring expenses. Add subscriptions, rent, or bills.</Text>
          </Card>
        ) : (
          <View style={styles.listContainer}>
            {recurring.map((rec) => (
              <RecurringItem
                key={rec.id}
                rec={rec}
                currency={profile?.currency ?? 'USD'}
                onToggle={async () => {
                  if (!user) return;
                  await updateDoc(doc(db, 'users', user.uid, 'recurring', rec.id), { is_paused: !rec.is_paused });
                  refreshRecurring();
                }}
                onDelete={async () => {
                  if (!user) return;
                  await deleteDoc(doc(db, 'users', user.uid, 'recurring', rec.id));
                  refreshRecurring();
                }}
              />
            ))}
          </View>
        )}
      </View>

      {/* Edit Category Modal */}
      {editingCat ? (
        <CategoryEditor
          category={editingCat}
          uid={user?.uid ?? ''}
          onClose={() => setEditingCat(null)}
          onSaved={() => { refreshCategories(); setEditingCat(null); }}
        />
      ) : null}

      {/* Add Category Modal */}
      {showAddCat ? (
        <CategoryEditor
          category={null}
          uid={user?.uid ?? ''}
          onClose={() => setShowAddCat(false)}
          onSaved={() => { refreshCategories(); setShowAddCat(false); }}
        />
      ) : null}

      {/* Add Recurring Modal */}
      {showAddRecurring ? (
        <AddRecurringModal
          uid={user?.uid ?? ''}
          categories={categories}
          currency={profile?.currency ?? 'USD'}
          onClose={() => setShowAddRecurring(false)}
          onSaved={() => { refreshRecurring(); setShowAddRecurring(false); }}
        />
      ) : null}
    </ScrollView>
  );
}

function BudgetRow({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <View style={styles.budgetRow}>
      <Text style={[styles.budgetRowLabel, bold && styles.boldLabel]}>{label}</Text>
      <Text style={[styles.budgetRowValue, bold && styles.boldValue, !!color && { color }]}>{value}</Text>
    </View>
  );
}

function RecurringItem({ rec, currency, onToggle, onDelete }: {
  rec: RecurringExpense;
  currency: string;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const Icon = rec.category ? getCategoryIcon(rec.category.icon) : Calendar;
  return (
    <Card padding="sm">
      <View style={styles.recurringRow}>
        <View style={[styles.recIconCircle, { backgroundColor: (rec.category?.color || '#38bdf8') + '25' }]}>
          <Icon size={18} color={rec.category?.color || '#38bdf8'} />
        </View>
        <View style={styles.recDetails}>
          <Text style={[styles.recName, rec.is_paused && styles.pausedText]}>
            {rec.name}
          </Text>
          <Text style={styles.recMeta}>
            {formatMoney(rec.amount, currency)} • {rec.frequency}
          </Text>
        </View>
        <Pressable onPress={onToggle} style={styles.actionBtn}>
          {rec.is_paused ? <Play size={16} color="#34d399" /> : <Pause size={16} color="#fbbf24" />}
        </Pressable>
        <Pressable onPress={onDelete} style={styles.actionBtn}>
          <Trash2 size={16} color="#ef4444" />
        </Pressable>
      </View>
    </Card>
  );
}

function CategoryEditor({ category, uid, onClose, onSaved }: {
  category: Category | null;
  uid: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon ?? 'circle');
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0]);
  const [budget, setBudget] = useState(category ? String(category.budget_limit) : '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!uid) return;
    setSaving(true);
    const now = new Date().toISOString();
    const payload = {
      name: name.trim(),
      icon,
      color,
      budget_limit: parseFloat(budget) || 0,
      updated_at: now,
    };
    if (category) {
      await updateDoc(doc(db, 'users', uid, 'categories', category.id), payload);
    } else {
      await addDoc(userCollection(uid, 'categories'), { ...payload, sort_order: 999, created_at: now });
    }
    setSaving(false);
    onSaved();
  }

  async function handleDelete() {
    if (!category || !uid) return;
    setSaving(true);
    await deleteDoc(doc(db, 'users', uid, 'categories', category.id));
    setSaving(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={category ? 'Edit category' : 'New category'}>
      <View style={styles.modalForm}>
        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Food & Dining" />
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Icon</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconScroll}>
            {CATEGORY_ICONS.map((iconName) => {
              const IconComp = getCategoryIcon(iconName);
              const selected = icon === iconName;
              return (
                <Pressable
                  key={iconName}
                  onPress={() => setIcon(iconName)}
                  style={[styles.iconChoice, selected && styles.iconChoiceSelected]}
                >
                  <IconComp size={18} color={selected ? '#38bdf8' : '#94a3b8'} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Color</Text>
          <View style={styles.colorsRow}>
            {CATEGORY_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[styles.colorCircle, { backgroundColor: c }, color === c && styles.colorSelected]}
              />
            ))}
          </View>
        </View>

        <Input label="Monthly budget (optional)" keyboardType="numeric" value={budget} onChangeText={setBudget} placeholder="0" />

        <View style={styles.modalButtonsRow}>
          {category ? (
            <Button variant="danger" onPress={handleDelete} disabled={saving}>
              Delete
            </Button>
          ) : null}
          <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !name.trim()}>
            Save
          </Button>
        </View>
      </View>
    </Modal>
  );
}

function AddRecurringModal({ uid, categories, currency, onClose, onSaved }: {
  uid: string;
  categories: Category[];
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!uid) return;
    setSaving(true);
    const now = new Date().toISOString();
    await addDoc(userCollection(uid, 'recurring'), {
      name: name.trim(),
      amount: parseFloat(amount) || 0,
      currency,
      frequency,
      category_id: categoryId || null,
      next_due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      is_paused: false,
      created_at: now,
      updated_at: now,
    });
    setSaving(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="Add recurring expense">
      <View style={styles.modalForm}>
        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Netflix, Rent" />
        <Input label="Amount" keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="0" />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Frequency</Text>
          <View style={styles.freqRow}>
            {(['weekly', 'monthly', 'yearly'] as const).map((f) => {
              const selected = frequency === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFrequency(f)}
                  style={[styles.freqBtn, selected && styles.freqBtnSelected]}
                >
                  <Text style={[styles.freqText, selected && styles.freqTextSelected]}>{f}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !name.trim() || !parseFloat(amount)}>
          Add recurring expense
        </Button>
      </View>
    </Modal>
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
  summaryCard: {
    backgroundColor: '#1e293b',
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 12,
  },
  rowsContainer: {
    gap: 8,
  },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  budgetRowLabel: {
    fontSize: 13,
    color: '#94a3b8',
  },
  boldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
  budgetRowValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  boldValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 4,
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
  listContainer: {
    gap: 8,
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
  emptyText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  recurringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recDetails: {
    flex: 1,
  },
  recName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  pausedText: {
    textDecorationLine: 'line-through',
    color: '#64748b',
  },
  recMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  actionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  modalForm: {
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
  iconScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  iconChoice: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoiceSelected: {
    backgroundColor: '#0c4a6e',
    borderColor: '#38bdf8',
    borderWidth: 1,
  },
  colorsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  colorSelected: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  freqRow: {
    flexDirection: 'row',
    gap: 8,
  },
  freqBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  freqBtnSelected: {
    borderColor: '#38bdf8',
    backgroundColor: '#0c4a6e',
  },
  freqText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'capitalize',
  },
  freqTextSelected: {
    color: '#38bdf8',
  },
});
