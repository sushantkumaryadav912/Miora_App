import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Switch } from 'react-native';
import {
  Calendar,
  Pause,
  Play,
  Trash2,
  Clock,
  Check,
  Users,
  Landmark,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react-native';
import { updateDoc, deleteDoc, addDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { userCollection, db } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { calculateBudgetSummary, calculateCategorySpending } from '@/lib/budget';
import { getCategoryIcon, CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { BudgetSkeleton } from '@/components/skeletons/BudgetSkeleton';
import { DebtsScreen } from '@/screens/DebtsScreen';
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
  const { categories, transactions, recurring, debts, refreshCategories, refreshRecurring, loading } = useWorkspaceData();
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [showAddCat, setShowAddCat] = useState(false);
  const [showAddRecurring, setShowAddRecurring] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringExpense | null>(null);
  const [showDebts, setShowDebts] = useState(false);

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions, debts) : null),
    [profile, recurring, transactions, debts]
  );

  const categorySpending = useMemo(
    () => calculateCategorySpending(categories, transactions),
    [categories, transactions]
  );

  if (showDebts) {
    return <DebtsScreen onBack={() => setShowDebts(false)} />;
  }

  if (loading) {
    return <BudgetSkeleton />;
  }

  // Debts aggregate
  const activeDebts = debts.filter((d) => d.status !== 'settled');
  const lentTotal = activeDebts.filter((d) => d.type === 'lent').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0);
  const borrowedTotal = activeDebts.filter((d) => d.type === 'borrowed').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Budget & Commitments</Text>

        {/* Overview */}
        {summary && profile ? (
          <Card padding="lg" style={styles.summaryCard}>
            <View style={styles.summaryHeaderRow}>
              <Text style={styles.summaryTitle}>Monthly breakdown</Text>
              {!summary.isSalaryCredited ? (
                <View style={styles.salaryPendingBadge}>
                  <Text style={styles.salaryPendingBadgeText}>
                    Salary in {summary.daysUntilSalary}d
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.rowsContainer}>
              <BudgetRow
                label="Current balance (in hand/bank)"
                value={formatMoney(summary.currentBalance, profile.currency)}
                bold
                color="#007AFF"
              />
              <BudgetRow
                label="Monthly salary"
                subLabel={
                  summary.isSalaryCredited
                    ? 'Credited for current cycle'
                    : `Pending · arrives ${summary.salaryDay === 1 ? '1st' : `${summary.salaryDay}th`} of month`
                }
                value={formatMoney(summary.salaryAmount, profile.currency)}
                color={summary.isSalaryCredited ? '#34C759' : '#FF9500'}
              />
              {summary.extraIncome && summary.extraIncome > 0 ? (
                <BudgetRow
                  label="Extra income logged"
                  value={`+${formatMoney(summary.extraIncome, profile.currency)}`}
                  color="#34C759"
                  bold
                />
              ) : null}
              {summary.rolloverAmount && summary.rolloverAmount > 0 ? (
                <BudgetRow
                  label="Rollover from last month"
                  value={`+${formatMoney(summary.rolloverAmount, profile.currency)}`}
                  color="#5856D6"
                  bold
                />
              ) : null}
              <BudgetRow label="Protected (savings)" value={formatMoney(summary.protectedMoney, profile.currency)} color="#34C759" />
              <BudgetRow label="Committed (recurring & EMIs)" value={formatMoney(summary.committedMoney, profile.currency)} color="#FF9500" />
              <BudgetRow label="Spent this month" value={formatMoney(summary.spent, profile.currency)} color="#FF3B30" />
              <View style={styles.divider} />
              <BudgetRow
                label={summary.isSalaryCredited ? 'Safe to spend' : 'Safe to spend (Pre-salary)'}
                subLabel={
                  !summary.isSalaryCredited
                    ? `${formatMoney(Math.round(summary.dailySafeSpending), profile.currency)}/day until salary arrives`
                    : `${formatMoney(Math.round(summary.dailySafeSpending), profile.currency)}/day for remaining month`
                }
                value={formatMoney(summary.safeToSpend, profile.currency)}
                bold
                color="#007AFF"
              />
            </View>
          </Card>
        ) : null}

        {/* Friends & Family Dues Banner */}
        <Card padding="md" onPress={() => setShowDebts(true)} style={styles.duesCard}>
          <View style={styles.duesRow}>
            <View style={styles.duesIconCircle}>
              <Users size={20} color="#007AFF" />
            </View>
            <View style={styles.duesInfoCol}>
              <Text style={styles.duesTitle}>Friends & Family Dues</Text>
              <Text style={styles.duesSub}>
                {activeDebts.length === 0
                  ? 'No active peer debts'
                  : `Lent: ${formatMoney(lentTotal, profile?.currency ?? 'USD')} • Borrowed: ${formatMoney(borrowedTotal, profile?.currency ?? 'USD')}`}
              </Text>
            </View>
            <ChevronRight size={18} color="#8E8E93" />
          </View>
        </Card>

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

        {/* Recurring Expenses & EMIs */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recurring & EMIs</Text>
            <Button size="sm" variant="secondary" onPress={() => setShowAddRecurring(true)}>
              + Add
            </Button>
          </View>

          {recurring.length === 0 ? (
            <Card padding="md">
              <Text style={styles.emptyText}>No recurring payments. Add bills, subscriptions, or EMI loans.</Text>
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

        {/* Add or Edit Recurring Expense / EMI Modal */}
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
    </View>
  );
}

function BudgetRow({
  label,
  value,
  color,
  bold,
  subLabel,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
  subLabel?: string;
}) {
  return (
    <View style={styles.budgetRow}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={[styles.budgetRowLabel, bold && styles.boldLabel]}>{label}</Text>
        {subLabel ? <Text style={styles.budgetRowSubLabel}>{subLabel}</Text> : null}
      </View>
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
  const Icon = rec.is_loan ? Landmark : rec.category ? getCategoryIcon(rec.category.icon) : Calendar;
  const todayStr = new Date().toISOString().split('T')[0];
  const isExpired = rec.end_date ? rec.end_date < todayStr : false;

  const isLoan = rec.is_loan;
  const paid = rec.paid_installments || 0;
  const total = rec.total_installments || 0;
  const loanProgress = total > 0 ? Math.min(100, (paid / total) * 100) : 0;

  return (
    <Card padding="sm" onPress={onPress}>
      <View style={styles.recurringRow}>
        <View style={[styles.recIconCircle, { backgroundColor: isLoan ? '#5856D620' : (rec.category?.color || '#007AFF') + '20' }]}>
          <Icon size={18} color={isLoan ? '#5856D6' : rec.category?.color || '#007AFF'} />
        </View>
        <View style={styles.recDetails}>
          <View style={styles.recHeaderLine}>
            <Text style={[styles.recName, (rec.is_paused || isExpired) && styles.pausedText]}>
              {rec.name}
            </Text>
            {isLoan ? (
              <View style={styles.loanBadge}>
                <Text style={styles.loanBadgeText}>Loan / EMI</Text>
              </View>
            ) : null}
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
            {rec.lender_name ? ` (${rec.lender_name})` : ''}
          </Text>

          {/* EMI Progress meter if loan */}
          {isLoan && total > 0 ? (
            <View style={styles.emiProgressBox}>
              <View style={styles.emiProgressTrack}>
                <View style={[styles.emiProgressFill, { width: `${loanProgress}%` }]} />
              </View>
              <Text style={styles.emiProgressText}>
                Paid {paid} of {total} EMIs ({Math.round(loanProgress)}%)
              </Text>
            </View>
          ) : null}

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
      await addDoc(userCollection(uid, 'categories'), {
        ...payload,
        sort_order: 99,
        created_at: now,
      });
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
        <Input label="Category name" value={name} onChangeText={setName} placeholder="e.g. Dining Out" />
        <Input label="Monthly budget limit (optional)" keyboardType="numeric" value={budget} onChangeText={setBudget} placeholder="0" />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Icon</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconScroll}>
            {CATEGORY_ICONS.map((ic) => {
              const IconComp = getCategoryIcon(ic);
              const selected = icon === ic;
              return (
                <Pressable
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[styles.iconChip, selected && styles.iconChipSelected]}
                >
                  <IconComp size={20} color={selected ? '#007AFF' : '#6E6E73'} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Color</Text>
          <View style={styles.colorsGrid}>
            {CATEGORY_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[styles.colorChip, { backgroundColor: c }, color === c && styles.colorChipSelected]}
              />
            ))}
          </View>
        </View>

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

  // Loan / EMI states
  const [isLoan, setIsLoan] = useState(recurring?.is_loan ?? false);
  const [lenderName, setLenderName] = useState(recurring?.lender_name ?? '');
  const [totalInstallments, setTotalInstallments] = useState(recurring?.total_installments ? String(recurring.total_installments) : '');
  const [paidInstallments, setPaidInstallments] = useState(recurring?.paid_installments ? String(recurring.paid_installments) : '');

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
      is_loan: isLoan,
      lender_name: isLoan ? lenderName.trim() || null : null,
      total_installments: isLoan ? parseInt(totalInstallments) || null : null,
      paid_installments: isLoan ? parseInt(paidInstallments) || null : null,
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
    <Modal open onClose={onClose} title={recurring ? (isLoan ? 'Edit EMI / Loan' : 'Edit Recurring Payment') : (isLoan ? 'Add EMI / Loan' : 'Add Recurring Payment')} heightPercent="75%">
      <View style={styles.modalForm}>
        {/* Loan / EMI Switch */}
        <View style={styles.loanToggleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Landmark size={18} color="#5856D6" />
            <Text style={styles.loanToggleLabel}>Is this a Loan / EMI?</Text>
          </View>
          <Switch
            value={isLoan}
            onValueChange={setIsLoan}
            trackColor={{ false: '#E5E5EA', true: '#5856D6' }}
          />
        </View>

        <Input
          label={isLoan ? 'Loan / Item Name' : 'Payment Name'}
          value={name}
          onChangeText={setName}
          placeholder={isLoan ? 'e.g. Phone EMI, Car Loan' : 'e.g. Mobile Plan, Netflix, Rent'}
        />

        <Input
          label={isLoan ? `Monthly EMI Amount (${currency})` : `Amount (${currency})`}
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
          placeholder="0"
        />

        {/* Loan Specific Fields */}
        {isLoan ? (
          <View style={styles.loanFieldsBox}>
            <Input
              label="Lender / Bank Name"
              value={lenderName}
              onChangeText={setLenderName}
              placeholder="e.g. HDFC Bank, Apple Finance"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Total EMIs"
                  keyboardType="numeric"
                  value={totalInstallments}
                  onChangeText={setTotalInstallments}
                  placeholder="e.g. 12"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Paid EMIs So Far"
                  keyboardType="numeric"
                  value={paidInstallments}
                  onChangeText={setPaidInstallments}
                  placeholder="e.g. 2"
                />
              </View>
            </View>
          </View>
        ) : null}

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
        </View>

        <View style={styles.fieldGroup}>
          <View style={styles.fieldHeaderRow}>
            <Text style={styles.fieldLabel}>End Date (Optional)</Text>
            <Pressable onPress={() => setHasEndDate(!hasEndDate)}>
              <Text style={styles.toggleTextBtn}>{hasEndDate ? 'Set No End Date' : '+ Add End Date'}</Text>
            </Pressable>
          </View>

          {hasEndDate ? (
            <Input
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD (e.g. 2026-12-31)"
            />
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
            {recurring ? 'Save Changes' : 'Add Payment'}
          </Button>
        </View>
      </View>
    </Modal>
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
    paddingBottom: 110,
    gap: 16,
  },
  title: {
    fontSize: 40,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.5,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  salaryPendingBadge: {
    backgroundColor: '#FFF3E0',
    borderColor: '#FFE0B2',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  salaryPendingBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF9500',
  },
  rowsContainer: {
    gap: 8,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  budgetRowLabel: {
    fontSize: 15,
    color: '#6E6E73',
  },
  budgetRowSubLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 1,
  },
  budgetRowValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  boldLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  boldValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 4,
  },
  duesCard: {
    backgroundColor: '#FFFFFF',
  },
  duesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  duesIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EAF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duesInfoCol: {
    flex: 1,
    gap: 2,
  },
  duesTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  duesSub: {
    fontSize: 12,
    color: '#6E6E73',
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  listContainer: {
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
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
    gap: 6,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  categoryAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
  },
  overBudgetAmount: {
    color: '#FF3B30',
    fontWeight: '700',
  },
  catProgressTrack: {
    height: 5,
    backgroundColor: '#F2F2F7',
    borderRadius: 3,
    overflow: 'hidden',
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 3,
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
    gap: 4,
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
    color: '#8E8E93',
  },
  loanBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#5856D615',
  },
  loanBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5856D6',
  },
  pausedBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: '#FF950020',
  },
  pausedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF9500',
  },
  expiredBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: '#FF3B3020',
  },
  expiredBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF3B30',
  },
  recMeta: {
    fontSize: 12,
    color: '#6E6E73',
  },
  emiProgressBox: {
    marginTop: 3,
    gap: 3,
  },
  emiProgressTrack: {
    height: 4,
    backgroundColor: '#F2F2F7',
    borderRadius: 2,
    overflow: 'hidden',
  },
  emiProgressFill: {
    height: '100%',
    backgroundColor: '#5856D6',
    borderRadius: 2,
  },
  emiProgressText: {
    fontSize: 12,
    color: '#5856D6',
    fontWeight: '600',
  },
  dateRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dateRangeText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  dateDot: {
    fontSize: 12,
    color: '#8E8E93',
  },
  actionBtn: {
    padding: 6,
  },
  modalForm: {
    gap: 14,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3C3C43',
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleTextBtn: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  noEndDateHint: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  loanToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#5856D610',
    borderRadius: 12,
  },
  loanToggleLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5856D6',
  },
  loanFieldsBox: {
    gap: 10,
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
  },
  iconScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  iconChip: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipSelected: {
    backgroundColor: '#EAF3FF',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  colorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  colorChipSelected: {
    borderWidth: 3,
    borderColor: '#1C1C1E',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  freqGrid: {
    gap: 6,
  },
  freqCard: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  freqCardSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  freqCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  freqCardTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  freqCardTitleSelected: {
    color: '#007AFF',
    fontWeight: '700',
  },
  freqCardDesc: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  catPickerScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  catChipSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  catChipText: {
    fontSize: 12,
    color: '#6E6E73',
  },
  catChipTextSelected: {
    color: '#007AFF',
    fontWeight: '700',
  },
});
