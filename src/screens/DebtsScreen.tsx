import { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, type ViewStyle } from 'react-native';
import {
  ChevronLeft,
  Users,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Edit3,
  Check,
  AlertCircle,
} from 'lucide-react-native';
import { addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { db, userCollection } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import type { Debt, DebtType } from '@/types';

type DebtFilter = 'all' | 'lent' | 'borrowed' | 'settled';

export function DebtsScreen({ onBack }: { onBack: () => void }) {
  const { user, profile } = useAuth();
  const { debts, refreshDebts } = useWorkspaceData();
  const [filter, setFilter] = useState<DebtFilter>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);

  const currency = profile?.currency ?? 'USD';

  // Calculate Aggregates
  const stats = useMemo(() => {
    let totalLent = 0;
    let totalBorrowed = 0;

    debts.forEach((d) => {
      if (d.status !== 'settled') {
        if (d.type === 'lent') totalLent += d.remaining_amount || d.amount;
        if (d.type === 'borrowed') totalBorrowed += d.remaining_amount || d.amount;
      }
    });

    const net = totalLent - totalBorrowed;
    return { totalLent, totalBorrowed, net };
  }, [debts]);

  // Filtered List
  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (filter === 'all') return d.status !== 'settled';
      if (filter === 'lent') return d.type === 'lent' && d.status !== 'settled';
      if (filter === 'borrowed') return d.type === 'borrowed' && d.status !== 'settled';
      if (filter === 'settled') return d.status === 'settled';
      return true;
    });
  }, [debts, filter]);

  async function handleToggleSettle(debt: Debt) {
    if (!user) return;
    const newStatus = debt.status === 'settled' ? 'pending' : 'settled';
    const newRemaining = newStatus === 'settled' ? 0 : debt.amount;
    const now = new Date().toISOString();

    await updateDoc(doc(db, 'users', user.uid, 'debts', debt.id), {
      status: newStatus,
      remaining_amount: newRemaining,
      updated_at: now,
    });
    refreshDebts();
  }

  async function handleDelete(id: string) {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'debts', id));
    refreshDebts();
  }

  return (
    <View style={styles.container}>
      {/* Mobile Header Bar */}
      <View style={styles.topHeaderBar}>
        <Pressable
          onPress={onBack}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <ChevronLeft size={22} color="#007AFF" strokeWidth={2.6} />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Friends & Family Dues</Text>
        <Pressable
          onPress={() => setShowAddModal(true)}
          style={styles.addIconBtn}
        >
          <Plus size={20} color="#007AFF" strokeWidth={2.4} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Net Balance Hero Card */}
        <View style={[styles.netHeroCard, stats.net < 0 && styles.netHeroCardDebt]}>
          <Text style={styles.netHeroLabel}>Net Peer Balance</Text>
          <Text style={styles.netHeroAmount}>
            {stats.net >= 0 ? '+' : ''}{formatMoney(stats.net, currency)}
          </Text>
          <Text style={styles.netHeroSub}>
            {stats.net > 0
              ? 'You are owed more than you owe overall'
              : stats.net < 0
              ? 'You owe more to others than you are owed'
              : 'All peer debts and dues are balanced'}
          </Text>

          <View style={styles.netStatsRow}>
            <View style={styles.netStatCol}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ArrowDownLeft size={14} color="#34C759" />
                <Text style={styles.netStatLabel}>You are owed (Lent)</Text>
              </View>
              <Text style={styles.netStatValLent}>{formatMoney(stats.totalLent, currency)}</Text>
            </View>
            <View style={styles.netStatDivider} />
            <View style={styles.netStatCol}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ArrowUpRight size={14} color="#FF3B30" />
                <Text style={styles.netStatLabel}>You owe (Borrowed)</Text>
              </View>
              <Text style={styles.netStatValBorrowed}>{formatMoney(stats.totalBorrowed, currency)}</Text>
            </View>
          </View>
        </View>

        {/* Filter Segment Pills */}
        <View style={styles.filterPillRow}>
          <Pressable
            onPress={() => setFilter('all')}
            style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
          >
            <Text style={[styles.filterPillText, filter === 'all' && styles.filterPillTextActive]}>
              Active ({debts.filter((d) => d.status !== 'settled').length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('lent')}
            style={[styles.filterPill, filter === 'lent' && styles.filterPillActive]}
          >
            <Text style={[styles.filterPillText, filter === 'lent' && styles.filterPillTextActive]}>
              I Lent
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('borrowed')}
            style={[styles.filterPill, filter === 'borrowed' && styles.filterPillActive]}
          >
            <Text style={[styles.filterPillText, filter === 'borrowed' && styles.filterPillTextActive]}>
              I Borrowed
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('settled')}
            style={[styles.filterPill, filter === 'settled' && styles.filterPillActive]}
          >
            <Text style={[styles.filterPillText, filter === 'settled' && styles.filterPillTextActive]}>
              Settled
            </Text>
          </Pressable>
        </View>

        {/* Dues List */}
        {filteredDebts.length === 0 ? (
          <Card padding="lg">
            <View style={styles.emptyContainer}>
              <Users size={36} color="#8E8E93" />
              <Text style={styles.emptyTitle}>No records in this tab</Text>
              <Text style={styles.emptySubtitle}>
                Track loans given to friends or money borrowed with due dates and 1-tap settlements.
              </Text>
              <Button size="sm" onPress={() => setShowAddModal(true)} style={{ marginTop: 12 }}>
                + Add New Record
              </Button>
            </View>
          </Card>
        ) : (
          <View style={styles.debtsList}>
            {filteredDebts.map((item) => {
              const isLent = item.type === 'lent';
              const isSettled = item.status === 'settled';

              return (
                <Card key={item.id} padding="md" style={styles.debtCard}>
                  <View style={styles.debtTopRow}>
                    <View style={styles.personGroup}>
                      <View
                        style={[
                          styles.typeIconCircle,
                          { backgroundColor: isSettled ? '#8E8E9320' : isLent ? '#34C75920' : '#FF3B3020' },
                        ]}
                      >
                        {isSettled ? (
                          <CheckCircle2 size={18} color="#8E8E93" />
                        ) : isLent ? (
                          <ArrowDownLeft size={18} color="#34C759" />
                        ) : (
                          <ArrowUpRight size={18} color="#FF3B30" />
                        )}
                      </View>
                      <View>
                        <Text style={styles.personName}>{item.person_name}</Text>
                        <View style={styles.tagRow}>
                          <View
                            style={[
                              styles.typeBadge,
                              { backgroundColor: isSettled ? '#8E8E9320' : isLent ? '#34C75915' : '#FF3B3015' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.typeBadgeText,
                                { color: isSettled ? '#8E8E93' : isLent ? '#34C759' : '#FF3B30' },
                              ]}
                            >
                              {isSettled ? 'Settled' : isLent ? 'You Lent (Receivable)' : 'You Borrowed (Payable)'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.debtAmount,
                        { color: isSettled ? '#8E8E93' : isLent ? '#34C759' : '#FF3B30' },
                      ]}
                    >
                      {isLent ? '+' : '-'}{formatMoney(item.amount, currency)}
                    </Text>
                  </View>

                  {item.notes ? <Text style={styles.notesText}>{item.notes}</Text> : null}

                  <View style={styles.debtFooter}>
                    <View style={styles.dateMeta}>
                      <Clock size={12} color="#8E8E93" />
                      <Text style={styles.dateText}>
                        {item.due_date ? `Due ${item.due_date}` : `Created ${new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
                      </Text>
                    </View>

                    <View style={styles.actionButtonsRow}>
                      <Pressable
                        onPress={() => handleToggleSettle(item)}
                        style={[
                          styles.settleBtn,
                          isSettled ? styles.settleBtnActive : styles.settleBtnInactive,
                        ]}
                      >
                        <Check size={14} color={isSettled ? '#8E8E93' : '#34C759'} strokeWidth={2.6} />
                        <Text
                          style={[
                            styles.settleBtnText,
                            { color: isSettled ? '#8E8E93' : '#34C759' },
                          ]}
                        >
                          {isSettled ? 'Reopen' : 'Mark Settled'}
                        </Text>
                      </Pressable>

                      <Pressable onPress={() => setEditingDebt(item)} style={styles.iconActionBtn}>
                        <Edit3 size={15} color="#007AFF" />
                      </Pressable>

                      <Pressable onPress={() => handleDelete(item.id)} style={styles.iconActionBtn}>
                        <Trash2 size={15} color="#FF3B30" />
                      </Pressable>
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Debt Modal */}
      {(showAddModal || editingDebt) ? (
        <DebtEditorModal
          debt={editingDebt}
          currency={currency}
          onClose={() => {
            setShowAddModal(false);
            setEditingDebt(null);
          }}
          onSaved={() => {
            refreshDebts();
            setShowAddModal(false);
            setEditingDebt(null);
          }}
        />
      ) : null}
    </View>
  );
}

// -------------------------------------------------------------
// Add / Edit Modal Component
// -------------------------------------------------------------
function DebtEditorModal({
  debt,
  currency,
  onClose,
  onSaved,
}: {
  debt: Debt | null;
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [personName, setPersonName] = useState(debt?.person_name ?? '');
  const [amount, setAmount] = useState(debt ? String(debt.amount) : '');
  const [type, setType] = useState<DebtType>(debt?.type ?? 'lent');
  const [dueDate, setDueDate] = useState(debt?.due_date ?? '');
  const [notes, setNotes] = useState(debt?.notes ?? '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!user) return;
    const numAmt = parseFloat(amount);
    if (!numAmt || numAmt <= 0 || !personName.trim()) return;

    setSaving(true);
    const now = new Date().toISOString();

    try {
      if (debt) {
        await updateDoc(doc(db, 'users', user.uid, 'debts', debt.id), {
          person_name: personName.trim(),
          amount: numAmt,
          remaining_amount: debt.status === 'settled' ? 0 : numAmt,
          type,
          due_date: dueDate.trim() || null,
          notes: notes.trim() || null,
          updated_at: now,
        });
      } else {
        await addDoc(userCollection(user.uid, 'debts'), {
          user_id: user.uid,
          person_name: personName.trim(),
          amount: numAmt,
          remaining_amount: numAmt,
          type,
          status: 'pending',
          due_date: dueDate.trim() || null,
          notes: notes.trim() || null,
          created_at: now,
          updated_at: now,
        });
      }
      setSaving(false);
      onSaved();
    } catch (err) {
      console.error('Failed to save debt record:', err);
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={debt ? 'Edit Record' : 'Record Due / Loan'}>
      <View style={styles.modalForm}>
        {/* Type Toggle: Lent vs Borrowed */}
        <View style={styles.typeSelectorRow}>
          <Pressable
            onPress={() => setType('lent')}
            style={[styles.typeSelectBtn, type === 'lent' && styles.typeSelectBtnLent]}
          >
            <ArrowDownLeft size={16} color={type === 'lent' ? '#34C759' : '#8E8E93'} />
            <Text style={[styles.typeSelectText, type === 'lent' && styles.typeSelectTextActive]}>
              I Lent (They owe me)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setType('borrowed')}
            style={[styles.typeSelectBtn, type === 'borrowed' && styles.typeSelectBtnBorrowed]}
          >
            <ArrowUpRight size={16} color={type === 'borrowed' ? '#FF3B30' : '#8E8E93'} />
            <Text style={[styles.typeSelectText, type === 'borrowed' && styles.typeSelectTextActive]}>
              I Borrowed (I owe them)
            </Text>
          </Pressable>
        </View>

        <Input
          label="Person / Contact Name"
          placeholder="e.g. John Doe, Sarah"
          value={personName}
          onChangeText={setPersonName}
        />

        <Input
          label={`Amount (${currency})`}
          placeholder="0"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

        <Input
          label="Expected Due Date (Optional - YYYY-MM-DD)"
          placeholder="e.g. 2026-10-15"
          value={dueDate}
          onChangeText={setDueDate}
        />

        <Input
          label="Notes / Reason (Optional)"
          placeholder="e.g. Dinner bill split, Emergency loan"
          value={notes}
          onChangeText={setNotes}
        />

        <Button
          fullWidth
          onPress={handleSave}
          loading={saving}
          disabled={saving || !personName.trim() || !parseFloat(amount)}
        >
          {debt ? 'Save Changes' : 'Record Due'}
        </Button>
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
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 14,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.06)',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonPressed: {
    opacity: 0.6,
  },
  backButtonText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  addIconBtn: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: '#EAF3FF',
  },
  netHeroCard: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(0, 122, 255, 0.88)' : '#007AFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.35)' : '#007AFF',
    padding: 24,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        } as ViewStyle)
      : {}),
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
  netHeroCardDebt: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(52, 56, 68, 0.9)' : '#343844',
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.25)' : '#343844',
    shadowColor: '#000000',
  },
  netHeroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  netHeroAmount: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    marginVertical: 8,
    letterSpacing: -0.8,
  },
  netHeroSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: 12,
  },
  netStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 14,
    padding: 12,
  },
  netStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  netStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  netStatLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  netStatValLent: {
    fontSize: 15,
    fontWeight: '800',
    color: '#E7F9ED',
  },
  netStatValBorrowed: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFE8E6',
  },
  filterPillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  filterPillActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  debtsList: {
    gap: 8,
  },
  debtCard: {
    gap: 8,
  },
  debtTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  personGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  typeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  tagRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  debtAmount: {
    fontSize: 20,
    fontWeight: '800',
  },
  notesText: {
    fontSize: 12,
    color: '#6E6E73',
    fontStyle: 'italic',
    paddingLeft: 46,
  },
  debtFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
    paddingTop: 8,
    marginTop: 4,
  },
  dateMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  settleBtnInactive: {
    borderColor: '#34C75940',
    backgroundColor: '#34C75910',
  },
  settleBtnActive: {
    borderColor: '#8E8E9340',
    backgroundColor: '#8E8E9310',
  },
  settleBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
  },
  modalForm: {
    gap: 16,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  typeSelectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    backgroundColor: '#FFFFFF',
  },
  typeSelectBtnLent: {
    borderColor: '#34C759',
    backgroundColor: '#E7F9ED',
  },
  typeSelectBtnBorrowed: {
    borderColor: '#FF3B30',
    backgroundColor: '#FFE8E6',
  },
  typeSelectText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  typeSelectTextActive: {
    color: '#1C1C1E',
    fontWeight: '700',
  },
});

