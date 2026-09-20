import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Calendar, Pause, Play, Trash2, Edit3, Clock, Check } from 'lucide-react-native';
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
import type { Category, RecurringExpense, RecurringFrequency } from '@/types';

const FREQUENCY_OPTIONS: { value: RecurringFrequency; label: string; desc: string }[] = [
  { value: 'weekly', label: 'Weekly', desc: 'Every 7 days' },
  { value: '28_days', label: '28 Days', desc: 'Mobile plans (4 weeks)' },
  { value: 'monthly', label: 'Monthly', desc: 'Rent, Netflix, subscriptions' },
  { value: 'yearly', label: 'Yearly', desc: 'Annual plans & insurance' },
];

function formatFreqLabel(freq: RecurringFrequency): string {
  switch (freq) {
    case 'weekly':
      return 'Weekly';
    case '28_days':
      return 'Every 28 Days';
    case 'monthly':
      return 'Monthly';
    case 'yearly':
      return 'Yearly';
    default:
      return freq;
  }
}

function formatDateDisplay(dateStr?: string | null): string {
  if (!dateStr) return 'No end date';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

export function BudgetScreen() {
  const { profile, user } = useAuth();
  const { categories, transactions, recurring, refreshCategories, refreshRecurring } = useWorkspaceData();
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [showAddCat, setShowAddCat] = useState(false);
  const [showAddRecurring, setShowAddRecurring] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringExpense | null>(null);

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions) : null),
    [profile, recurring, transactions]
  );

  const categorySpending = useMemo(
    () => calculateCategorySpending(categories, transactions),
    [categories, transactions]
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Budget</Text>

        {/* Overview */}
        {summary && profile ? (
          <Card padding="lg" style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Monthly breakdown</Text>
            <View style={styles.rowsContainer}>
              <BudgetRow label="Monthly income" value={formatMoney(summary.monthlyTotal, profile.currency)} />
              <BudgetRow label="Protected (savings)" value={formatMoney(summary.protectedMoney, profile.currency)} color="#34C759" />
              <BudgetRow label="Committed (recurring)" value={formatMoney(summary.committedMoney, profile.currency)} color="#FF9500" />
              <BudgetRow label="Spent this month" value={formatMoney(summary.spent, profile.currency)} color="#FF3B30" />
              <View style={styles.divider} />
              <BudgetRow label="Safe to spend" value={formatMoney(summary.safeToSpend, profile.currency)} bold color="#007AFF" />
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
                      <View style={[styles.categoryIconCircle, { backgroundColor: category.color + '20' }]}>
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
                                { backgroundColor: over ? '#FF3B30' : category.color },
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
              <Text style={styles.emptyText}>No recurring expenses. Add subscriptions, rent, or mobile recharges.</Text>
            </Card>
          ) : (
            <View style={styles.listContainer}>
              {recurring.map((rec) => (
                <RecurringItem
                  key={rec.id}
                  rec={rec}
                  currency={profile?.currency ?? 'USD'}
                  onPress={() => setEditingRecurring(rec)}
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

        {/* Add or Edit Recurring Expense Modal */}
        {(showAddRecurring || editingRecurring) ? (
          <RecurringEditorModal
            recurring={editingRecurring}
            uid={user?.uid ?? ''}
            categories={categories}
            currency={profile?.currency ?? 'USD'}
            onClose={() => {
              setShowAddRecurring(false);
              setEditingRecurring(null);
            }}
            onSaved={() => {
              refreshRecurring();
              setShowAddRecurring(false);
              setEditingRecurring(null);
            }}
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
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

function RecurringItem({ rec, currency, onPress, onToggle, onDelete }: {
  rec: RecurringExpense;
  currency: string;
  onPress: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const Icon = rec.category ? getCategoryIcon(rec.category.icon) : Calendar;
  const todayStr = new Date().toISOString().split('T')[0];
  const isExpired = rec.end_date ? rec.end_date < todayStr : false;

  return (
    <Card padding="sm" onPress={onPress}>
      <View style={styles.recurringRow}>
        <View style={[styles.recIconCircle, { backgroundColor: (rec.category?.color || '#007AFF') + '20' }]}>
          <Icon size={18} color={rec.category?.color || '#007AFF'} />
        </View>
        <View style={styles.recDetails}>
          <View style={styles.recHeaderLine}>
            <Text style={[styles.recName, (rec.is_paused || isExpired) && styles.pausedText]}>
              {rec.name}
            </Text>
            {isExpired ? (
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredBadgeText}>Expired</Text>
              </View>
            ) : rec.is_paused ? (
              <View style={styles.pausedBadge}>
                <Text style={styles.pausedBadgeText}>Paused</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.recMeta}>
            {formatMoney(rec.amount, currency)} • {formatFreqLabel(rec.frequency)}
          </Text>

          {/* Date range details: Started & End date */}
          <View style={styles.dateRangeRow}>
            <Clock size={12} color="#8E8E93" />
            <Text style={styles.dateRangeText}>
              Started: {formatDateDisplay(rec.start_date || rec.created_at?.split('T')[0])}
            </Text>
            <Text style={styles.dateDot}>•</Text>
            <Text style={[styles.dateRangeText, !!rec.end_date && { color: isExpired ? '#FF3B30' : '#34C759' }]}>
              {rec.end_date ? `Ends: ${formatDateDisplay(rec.end_date)}` : 'Ongoing'}
            </Text>
          </View>
        </View>
        <Pressable onPress={onToggle} style={styles.actionBtn}>
          {rec.is_paused ? <Play size={16} color="#34C759" /> : <Pause size={16} color="#FF9500" />}
        </Pressable>
        <Pressable onPress={onDelete} style={styles.actionBtn}>
          <Trash2 size={16} color="#FF3B30" />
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
                  <IconComp size={18} color={selected ? '#007AFF' : '#8E8E93'} />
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

function RecurringEditorModal({ recurring, uid, categories, currency, onClose, onSaved }: {
  recurring: RecurringExpense | null;
  uid: string;
  categories: Category[];
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const todayStr = new Date().toISOString().split('T')[0];

  const [name, setName] = useState(recurring?.name ?? '');
  const [amount, setAmount] = useState(recurring ? String(recurring.amount) : '');
  const [frequency, setFrequency] = useState<RecurringFrequency>(recurring?.frequency ?? 'monthly');
  const [categoryId, setCategoryId] = useState(recurring?.category_id ?? '');
  const [startDate, setStartDate] = useState(recurring?.start_date || todayStr);
  const [endDate, setEndDate] = useState(recurring?.end_date || '');
  const [hasEndDate, setHasEndDate] = useState(!!recurring?.end_date);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!uid) return;
    setSaving(true);
    const now = new Date().toISOString();
    const payload = {
      name: name.trim(),
      amount: parseFloat(amount) || 0,
      currency,
      frequency,
      category_id: categoryId || null,
      start_date: startDate.trim() || todayStr,
      end_date: hasEndDate && endDate.trim() ? endDate.trim() : null,
      updated_at: now,
    };

    if (recurring) {
      await updateDoc(doc(db, 'users', uid, 'recurring', recurring.id), payload);
    } else {
      await addDoc(userCollection(uid, 'recurring'), {
        ...payload,
        next_due_date: startDate.trim() || todayStr,
        is_paused: false,
        created_at: now,
      });
    }
    setSaving(false);
    onSaved();
  }

  async function handleDelete() {
    if (!recurring || !uid) return;
    setSaving(true);
    await deleteDoc(doc(db, 'users', uid, 'recurring', recurring.id));
    setSaving(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={recurring ? 'Edit Recurring Payment' : 'Add Recurring Payment'} heightPercent="75%">
      <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.modalForm}>
          <Input label="Payment Name" value={name} onChangeText={setName} placeholder="e.g. Mobile Plan, Netflix, Rent" />
          <Input label={`Amount (${currency})`} keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="0" />

          {/* Frequency picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Frequency</Text>
            <View style={styles.freqGrid}>
              {FREQUENCY_OPTIONS.map((opt) => {
                const selected = frequency === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setFrequency(opt.value)}
                    style={[styles.freqCard, selected && styles.freqCardSelected]}
                  >
                    <View style={styles.freqCardHeader}>
                      <Text style={[styles.freqCardTitle, selected && styles.freqCardTitleSelected]}>
                        {opt.label}
                      </Text>
                      {selected ? <Check size={14} color="#007AFF" strokeWidth={3} /> : null}
                    </View>
                    <Text style={styles.freqCardDesc}>{opt.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Category selection */}
          {categories.length > 0 ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Category (Optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catPickerScroll}>
                <Pressable
                  onPress={() => setCategoryId('')}
                  style={[styles.catChip, !categoryId && styles.catChipSelected]}
                >
                  <Text style={[styles.catChipText, !categoryId && styles.catChipTextSelected]}>None</Text>
                </Pressable>
                {categories.map((c) => {
                  const selected = categoryId === c.id;
                  const Icon = getCategoryIcon(c.icon);
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setCategoryId(c.id)}
                      style={[styles.catChip, selected && styles.catChipSelected]}
                    >
                      <Icon size={14} color={selected ? '#007AFF' : c.color} style={{ marginRight: 4 }} />
                      <Text style={[styles.catChipText, selected && styles.catChipTextSelected]}>{c.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Start Date & End Date */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD)</Text>
            <Input
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
            />
            <View style={styles.datePresetRow}>
              <Pressable onPress={() => setStartDate(todayStr)} style={styles.presetChip}>
                <Text style={styles.presetChipText}>Today</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const d = new Date();
                  const firstDay = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
                  setStartDate(firstDay);
                }}
                style={styles.presetChip}
              >
                <Text style={styles.presetChipText}>1st of Month</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldHeaderRow}>
              <Text style={styles.fieldLabel}>End Date (Optional)</Text>
              <Pressable onPress={() => setHasEndDate(!hasEndDate)}>
                <Text style={styles.toggleTextBtn}>{hasEndDate ? 'Set No End Date' : '+ Add End Date'}</Text>
              </Pressable>
            </View>

            {hasEndDate ? (
              <>
                <Input
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD (e.g. 2026-12-31)"
                />
                <View style={styles.datePresetRow}>
                  <Pressable
                    onPress={() => {
                      const d = new Date();
                      d.setMonth(d.getMonth() + 1);
                      setEndDate(d.toISOString().split('T')[0]);
                    }}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetChipText}>+1 Month</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const d = new Date();
                      d.setMonth(d.getMonth() + 3);
                      setEndDate(d.toISOString().split('T')[0]);
                    }}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetChipText}>+3 Months</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const d = new Date();
                      d.setFullYear(d.getFullYear() + 1);
                      setEndDate(d.toISOString().split('T')[0]);
                    }}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetChipText}>+1 Year</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <Text style={styles.noEndDateHint}>Ongoing payment with no fixed expiration date.</Text>
            )}
          </View>

          <View style={styles.modalButtonsRow}>
            {recurring ? (
              <Button variant="danger" onPress={handleDelete} disabled={saving}>
                Delete
              </Button>
            ) : null}
            <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !name.trim() || !parseFloat(amount)}>
              {recurring ? 'Save Changes' : 'Add Recurring Payment'}
            </Button>
          </View>
        </View>
      </ScrollView>
    </Modal>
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
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    fontSize: 14,
    color: '#8E8E93',
  },
  boldLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  budgetRowValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  boldValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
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
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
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
  emptyText: {
    fontSize: 13,
    color: '#8E8E93',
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
  recHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  pausedText: {
    textDecorationLine: 'line-through',
    color: '#8E8E93',
  },
  expiredBadge: {
    backgroundColor: '#FF3B301A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  expiredBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FF3B30',
  },
  pausedBadge: {
    backgroundColor: '#FF95001A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pausedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FF9500',
  },
  recMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: '#007AFF',
    marginTop: 2,
  },
  dateRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  dateRangeText: {
    fontSize: 11,
    color: '#8E8E93',
  },
  dateDot: {
    fontSize: 10,
    color: '#C7C7CC',
  },
  actionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
  },
  modalScroll: {
    maxHeight: 520,
  },
  modalForm: {
    gap: 12,
    paddingBottom: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3C3C43',
  },
  toggleTextBtn: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  freqGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  freqCard: {
    width: '48%',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F2F2F7',
    borderWidth: 1.5,
    borderColor: '#E5E5EA',
  },
  freqCardSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  freqCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  freqCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  freqCardTitleSelected: {
    color: '#007AFF',
  },
  freqCardDesc: {
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  catPickerScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  catChipSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#3C3C43',
  },
  catChipTextSelected: {
    color: '#007AFF',
    fontWeight: '700',
  },
  datePresetRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  presetChip: {
    backgroundColor: '#E5E5EA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  noEndDateHint: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  iconScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  iconChoice: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoiceSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
    borderWidth: 1.5,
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
    borderColor: '#1C1C1E',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
});
