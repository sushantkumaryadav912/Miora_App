import { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Target, Trash2, TrendingUp } from 'lucide-react-native';
import { deleteDoc, addDoc, updateDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { userCollection, db } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import type { Goal } from '@/types';

const GOAL_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

export function GoalsScreen() {
  const { profile, user } = useAuth();
  const { goals, refreshGoals } = useWorkspaceData();
  const [showAdd, setShowAdd] = useState(false);
  const [contributingTo, setContributingTo] = useState<Goal | null>(null);

  async function handleDelete(id: string) {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'goals', id));
    refreshGoals();
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Goals</Text>
        <Button size="sm" onPress={() => setShowAdd(true)}>
          + New goal
        </Button>
      </View>

      {goals.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Target size={36} color="#64748b" />
          <Text style={styles.emptyTitle}>No goals yet</Text>
          <Text style={styles.emptySubtitle}>Set savings goals and track your progress.</Text>
          <Button size="sm" onPress={() => setShowAdd(true)} style={styles.emptyBtn}>
            + Create a goal
          </Button>
        </View>
      ) : (
        <View style={styles.goalsList}>
          {goals.map((goal) => {
            const percentage = goal.target_amount > 0 ? Math.min(100, (goal.current_amount / goal.target_amount) * 100) : 0;
            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
            return (
              <Card key={goal.id} padding="md">
                <View style={styles.goalTopRow}>
                  <View style={styles.goalTitleGroup}>
                    <View style={[styles.goalIconCircle, { backgroundColor: goal.color + '25' }]}>
                      <Target size={20} color={goal.color} />
                    </View>
                    <View>
                      <Text style={styles.goalName}>{goal.name}</Text>
                      {goal.target_date ? (
                        <Text style={styles.goalDate}>
                          By {new Date(goal.target_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Pressable onPress={() => handleDelete(goal.id)} style={styles.deleteBtn}>
                    <Trash2 size={16} color="#ef4444" />
                  </Pressable>
                </View>

                <View style={styles.progressSection}>
                  <View style={styles.amountsRow}>
                    <Text style={styles.currentAmount}>
                      {formatMoney(goal.current_amount, profile?.currency ?? 'USD')}
                    </Text>
                    <Text style={styles.targetAmount}>
                      {formatMoney(goal.target_amount, profile?.currency ?? 'USD')}
                    </Text>
                  </View>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${percentage}%` as `${number}%`, backgroundColor: goal.color || '#34d399' },
                      ]}
                    />
                  </View>
                  <View style={styles.progressFooter}>
                    <Text style={styles.percentText}>{Math.round(percentage)}% complete</Text>
                    <Text style={styles.remainingText}>
                      {formatMoney(remaining, profile?.currency ?? 'USD')} to go
                    </Text>
                  </View>
                </View>

                {goal.monthly_contribution > 0 ? (
                  <View style={styles.monthlyRow}>
                    <TrendingUp size={12} color="#34d399" />
                    <Text style={styles.monthlyText}>
                      {formatMoney(goal.monthly_contribution, profile?.currency ?? 'USD')}/month
                    </Text>
                  </View>
                ) : null}

                <Button size="sm" variant="secondary" fullWidth onPress={() => setContributingTo(goal)}>
                  + Add contribution
                </Button>
              </Card>
            );
          })}
        </View>
      )}

      {showAdd ? (
        <AddGoalModal
          uid={user?.uid ?? ''}
          currency={profile?.currency ?? 'USD'}
          onClose={() => setShowAdd(false)}
          onSaved={() => { refreshGoals(); setShowAdd(false); }}
        />
      ) : null}

      {contributingTo ? (
        <ContributeModal
          goal={contributingTo}
          uid={user?.uid ?? ''}
          currency={profile?.currency ?? 'USD'}
          onClose={() => setContributingTo(null)}
          onSaved={() => { refreshGoals(); setContributingTo(null); }}
        />
      ) : null}
    </ScrollView>
  );
}

function AddGoalModal({ uid, currency, onClose, onSaved }: {
  uid: string;
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('');
  const [monthly, setMonthly] = useState('');
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!uid) return;
    setSaving(true);
    const now = new Date().toISOString();
    await addDoc(userCollection(uid, 'goals'), {
      name: name.trim(),
      target_amount: parseFloat(target) || 0,
      current_amount: parseFloat(current) || 0,
      monthly_contribution: parseFloat(monthly) || 0,
      color,
      created_at: now,
      updated_at: now,
    });
    setSaving(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="New savings goal">
      <View style={styles.modalForm}>
        <Input label="Goal name" value={name} onChangeText={setName} placeholder="e.g. Vacation, New laptop" />
        <Input label={`Target amount (${currency})`} keyboardType="numeric" value={target} onChangeText={setTarget} placeholder="0" />
        <Input label={`Already saved (${currency})`} keyboardType="numeric" value={current} onChangeText={setCurrent} placeholder="0" />
        <Input label={`Monthly contribution (${currency})`} keyboardType="numeric" value={monthly} onChangeText={setMonthly} placeholder="0" />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Color</Text>
          <View style={styles.colorsRow}>
            {GOAL_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[styles.colorCircle, { backgroundColor: c }, color === c && styles.colorSelected]}
              />
            ))}
          </View>
        </View>

        <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !name.trim() || !parseFloat(target)}>
          Create goal
        </Button>
      </View>
    </Modal>
  );
}

function ContributeModal({ goal, uid, currency, onClose, onSaved }: {
  goal: Goal;
  uid: string;
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    const newAmount = goal.current_amount + (parseFloat(amount) || 0);
    if (uid) {
      await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
        current_amount: newAmount,
        updated_at: new Date().toISOString(),
      });
    }
    setSaving(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={`Add to ${goal.name}`}>
      <View style={styles.modalForm}>
        <View style={styles.contribCenter}>
          <Text style={styles.contribLabel}>Current savings</Text>
          <Text style={styles.contribCurrent}>{formatMoney(goal.current_amount, currency)}</Text>
        </View>
        <Input
          label={`Contribution amount (${currency})`}
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
          placeholder="0"
        />
        <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !parseFloat(amount)}>
          Add contribution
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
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
  emptyBtn: {
    marginTop: 12,
  },
  goalsList: {
    gap: 12,
  },
  goalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  goalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  goalIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  goalDate: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  deleteBtn: {
    padding: 6,
  },
  progressSection: {
    gap: 6,
    marginBottom: 12,
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  currentAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  targetAmount: {
    fontSize: 13,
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
    borderRadius: 4,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  percentText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  remainingText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  monthlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  monthlyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34d399',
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
  colorsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  colorSelected: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  contribCenter: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  contribLabel: {
    fontSize: 13,
    color: '#94a3b8',
  },
  contribCurrent: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: 4,
  },
});
