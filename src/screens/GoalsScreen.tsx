import { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Target, Trash2, TrendingUp, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Users, ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { deleteDoc, addDoc, updateDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { userCollection, db } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { getCategoryIcon } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { GoalsSkeleton } from '@/components/skeletons/GoalsSkeleton';
import type { Goal, RecurringExpense, Debt } from '@/types';

const GOAL_COLORS = ['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF2D55', '#5AC8FA'];
type CalFilter = 'all' | 'recurring' | 'goals' | 'debts';

export function GoalsScreen() {
  const { profile, user } = useAuth();
  const { goals, recurring, debts, refreshGoals, loading } = useWorkspaceData();
  const [viewMode, setViewMode] = useState<'goals' | 'calendar'>('goals');
  const [showAdd, setShowAdd] = useState(false);
  const [contributingTo, setContributingTo] = useState<Goal | null>(null);

  if (loading) {
    return <GoalsSkeleton />;
  }

  async function handleDelete(id: string) {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'goals', id));
    refreshGoals();
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Goals & Schedule</Text>
          {viewMode === 'goals' ? (
            <Button size="sm" onPress={() => setShowAdd(true)}>
              + New goal
            </Button>
          ) : null}
        </View>

        {/* View Mode Segmented Control Pill */}
        <View style={styles.segmentContainer}>
          <Pressable
            onPress={() => setViewMode('goals')}
            style={[styles.segmentBtn, viewMode === 'goals' && styles.segmentBtnActive]}
          >
            <Target size={15} color={viewMode === 'goals' ? '#007AFF' : '#8E8E93'} />
            <Text style={[styles.segmentText, viewMode === 'goals' && styles.segmentTextActive]}>
              Savings Goals ({goals.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setViewMode('calendar')}
            style={[styles.segmentBtn, viewMode === 'calendar' && styles.segmentBtnActive]}
          >
            <CalendarIcon size={15} color={viewMode === 'calendar' ? '#007AFF' : '#8E8E93'} />
            <Text style={[styles.segmentText, viewMode === 'calendar' && styles.segmentTextActive]}>
              Schedule Calendar
            </Text>
          </Pressable>
        </View>

        {/* MODE 1: Goals List View */}
        {viewMode === 'goals' ? (
          <>
            {/* Quick banner to switch to Calendar */}
            <Pressable onPress={() => setViewMode('calendar')} style={styles.calBannerCard}>
              <View style={styles.calBannerIconCircle}>
                <CalendarIcon size={20} color="#007AFF" />
              </View>
              <View style={styles.calBannerTextCol}>
                <Text style={styles.calBannerTitle}>Payment & Target Calendar</Text>
                <Text style={styles.calBannerSub}>View goal deadlines & recurring due dates</Text>
              </View>
              <ChevronRight size={18} color="#007AFF" />
            </Pressable>

            {goals.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Target size={36} color="#8E8E93" />
                <Text style={styles.emptyTitle}>No goals yet</Text>
                <Text style={styles.emptySubtitle}>Set savings goals and track your financial milestones.</Text>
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
                          <View style={[styles.goalIconCircle, { backgroundColor: (goal.color || '#34C759') + '20' }]}>
                            <Target size={20} color={goal.color || '#34C759'} />
                          </View>
                          <View>
                            <Text style={styles.goalName}>{goal.name}</Text>
                            {goal.target_date ? (
                              <Text style={styles.goalDate}>
                                Target: {new Date(goal.target_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </Text>
                            ) : (
                              <Text style={styles.goalDate}>Ongoing Goal</Text>
                            )}
                          </View>
                        </View>
                        <Pressable onPress={() => handleDelete(goal.id)} style={styles.deleteBtn}>
                          <Trash2 size={16} color="#FF3B30" />
                        </Pressable>
                      </View>

                      <View style={styles.progressSection}>
                        <View style={styles.amountsRow}>
                          <Text style={styles.currentAmount}>
                            {formatMoney(goal.current_amount, profile?.currency ?? 'USD')}
                          </Text>
                          <Text style={styles.targetAmount}>
                            Target: {formatMoney(goal.target_amount, profile?.currency ?? 'USD')}
                          </Text>
                        </View>
                        <View style={styles.progressBarTrack}>
                          <View
                            style={[
                              styles.progressBarFill,
                              { width: `${percentage}%` as `${number}%`, backgroundColor: goal.color || '#34C759' },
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
                          <TrendingUp size={14} color="#34C759" />
                          <Text style={styles.monthlyText}>
                            {formatMoney(goal.monthly_contribution, profile?.currency ?? 'USD')}/month target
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
          </>
        ) : (
          /* MODE 2: Schedule Calendar View */
          <ScheduleCalendarView recurring={recurring} goals={goals} debts={debts} currency={profile?.currency ?? 'USD'} />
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
    </View>
  );
}

function getRecurringForDate(recurring: RecurringExpense[], targetDate: Date): RecurringExpense[] {
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth();
  const targetDay = targetDate.getDate();
  const targetDayOfWeek = targetDate.getDay();
  const targetTime = new Date(targetYear, targetMonth, targetDay).getTime();

  return recurring.filter((rec) => {
    if (rec.start_date) {
      const parts = rec.start_date.split('-');
      if (parts.length === 3) {
        const startDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
        if (targetTime < startDate) return false;
      }
    }

    if (rec.end_date) {
      const parts = rec.end_date.split('-');
      if (parts.length === 3) {
        const endDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
        if (targetTime > endDate) return false;
      }
    }

    const refStr = rec.next_due_date || rec.start_date || rec.created_at;
    let refDate = new Date();
    if (refStr) {
      const parts = refStr.split('T')[0].split('-');
      if (parts.length === 3) {
        refDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      }
    }

    const freq = rec.frequency || 'monthly';

    if (freq === 'weekly') {
      return targetDayOfWeek === refDate.getDay();
    }

    if (freq === '28_days') {
      const refTime = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime();
      const diffMs = targetTime - refTime;
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays % 28 === 0;
    }

    if (freq === 'yearly') {
      return targetMonth === refDate.getMonth() && targetDay === refDate.getDate();
    }

    const refDay = refDate.getDate();
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const expectedDay = Math.min(refDay, daysInTargetMonth);
    return targetDay === expectedDay;
  });
}

function getItemsForDate(
  recurring: RecurringExpense[],
  goals: Goal[],
  debts: Debt[] | undefined,
  targetDate: Date
): { rec: RecurringExpense[]; goals: Goal[]; debts: Debt[] } {
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth();
  const targetDay = targetDate.getDate();

  const matchedRec = getRecurringForDate(recurring, targetDate);

  const matchedGoals = goals.filter((g) => {
    if (g.target_date) {
      const parts = g.target_date.split('T')[0].split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0]);
        const m = parseInt(parts[1]) - 1;
        const d = parseInt(parts[2]);
        if (y === targetYear && m === targetMonth && d === targetDay) {
          return true;
        }
      }
    }
    return false;
  });

  const matchedDebts = (debts || []).filter((d) => {
    if (d.status === 'settled' || !d.due_date) return false;
    const parts = d.due_date.split('T')[0].split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0]);
      const m = parseInt(parts[1]) - 1;
      const d = parseInt(parts[2]);
      return y === targetYear && m === targetMonth && d === targetDay;
    }
    return false;
  });

  return { rec: matchedRec, goals: matchedGoals, debts: matchedDebts };
}

function formatFreqLabel(freq: string): string {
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

function ScheduleCalendarView({
  recurring,
  goals,
  debts = [],
  currency,
}: {
  recurring: RecurringExpense[];
  goals: Goal[];
  debts?: Debt[];
  currency: string;
}) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());
  const [filter, setFilter] = useState<CalFilter>('all');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const dayMap = useMemo(() => {
    const map: Record<number, { rec: RecurringExpense[]; goals: Goal[]; debts: Debt[] }> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const res = getItemsForDate(recurring, goals, debts, date);
      if (res.rec.length > 0 || res.goals.length > 0 || res.debts.length > 0) {
        map[d] = res;
      }
    }
    return map;
  }, [recurring, goals, debts, year, month, daysInMonth]);

  const selectedDateObj = new Date(year, month, Math.min(selectedDay, daysInMonth));
  const selectedData = dayMap[selectedDay] || { rec: [], goals: [], debts: [] };

  const showRec = filter === 'all' || filter === 'recurring';
  const showGoals = filter === 'all' || filter === 'goals';
  const showDebts = filter === 'all' || filter === 'debts';

  const selectedRecList = showRec ? selectedData.rec : [];
  const selectedGoalsList = showGoals ? selectedData.goals : [];
  const selectedDebtsList = showDebts ? selectedData.debts : [];
  const totalSelectedCount = selectedRecList.length + selectedGoalsList.length + selectedDebtsList.length;

  const allMonthEvents = useMemo(() => {
    const list: { day: number; type: 'recurring' | 'goal' | 'debt'; rec?: RecurringExpense; goal?: Goal; debt?: Debt }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      if (dayMap[d]) {
        if (showRec) {
          dayMap[d].rec.forEach((rec) => list.push({ day: d, type: 'recurring', rec }));
        }
        if (showGoals) {
          dayMap[d].goals.forEach((goal) => list.push({ day: d, type: 'goal', goal }));
        }
        if (showDebts) {
          dayMap[d].debts.forEach((debt) => list.push({ day: d, type: 'debt', debt }));
        }
      }
    }
    return list;
  }, [dayMap, daysInMonth, showRec, showGoals, showDebts]);

  function prevMonth() {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(1);
  }

  function nextMonth() {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(1);
  }

  function jumpToToday() {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDay(now.getDate());
  }

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  return (
    <Card padding="md">
      {/* Month Header Navigation */}
      <View style={styles.calSheetHeader}>
        <Text style={styles.calSheetMonthText}>{monthName}</Text>
        <View style={styles.calSheetNavRow}>
          {!isCurrentMonth ? (
            <Pressable onPress={jumpToToday} style={styles.calTodayBtn}>
              <Text style={styles.calTodayBtnText}>Today</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={prevMonth} style={styles.calNavBtn}>
            <ChevronLeft size={18} color="#007AFF" />
          </Pressable>
          <Pressable onPress={nextMonth} style={styles.calNavBtn}>
            <ChevronRight size={18} color="#007AFF" />
          </Pressable>
        </View>
      </View>

      {/* Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterPillRow}
        style={styles.filterPillScroll}
      >
        <Pressable
          onPress={() => setFilter('all')}
          style={[styles.filterPill, filter === 'all' && styles.filterPillSelected]}
        >
          <Text style={[styles.filterPillText, filter === 'all' && styles.filterPillTextSelected]}>All Schedule</Text>
        </Pressable>
        <Pressable
          onPress={() => setFilter('recurring')}
          style={[styles.filterPill, filter === 'recurring' && styles.filterPillSelected]}
        >
          <Text style={[styles.filterPillText, filter === 'recurring' && styles.filterPillTextSelected]}>Payments ({recurring.length})</Text>
        </Pressable>
        <Pressable
          onPress={() => setFilter('goals')}
          style={[styles.filterPill, filter === 'goals' && styles.filterPillSelected]}
        >
          <Text style={[styles.filterPillText, filter === 'goals' && styles.filterPillTextSelected]}>Goals ({goals.length})</Text>
        </Pressable>
        <Pressable
          onPress={() => setFilter('debts')}
          style={[styles.filterPill, filter === 'debts' && styles.filterPillSelected]}
        >
          <Text style={[styles.filterPillText, filter === 'debts' && styles.filterPillTextSelected]}>
            Peer Dues ({debts.filter((d) => d.status !== 'settled' && d.due_date).length})
          </Text>
        </Pressable>
      </ScrollView>

      {/* Weekday Header */}
      <View style={styles.weekDaysRow}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
          <Text key={idx} style={styles.weekDayText}>{day}</Text>
        ))}
      </View>

      {/* Days Grid */}
      <View style={styles.daysGrid}>
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <View key={`empty-${idx}`} style={styles.dayCell} />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const d = idx + 1;
          const isToday = isCurrentMonth && today.getDate() === d;
          const isSelected = selectedDay === d;
          const cellData = dayMap[d];
          const hasRec = showRec && cellData?.rec && cellData.rec.length > 0;
          const hasGoals = showGoals && cellData?.goals && cellData.goals.length > 0;
          const hasDebts = showDebts && cellData?.debts && cellData.debts.length > 0;

          return (
            <Pressable
              key={d}
              onPress={() => setSelectedDay(d)}
              style={[
                styles.dayCell,
                isSelected && styles.dayCellSelected,
                isToday && !isSelected && styles.dayCellToday,
              ]}
            >
              <Text
                style={[
                  styles.dayNumberText,
                  isSelected && styles.dayNumberSelected,
                  isToday && !isSelected && styles.dayNumberToday,
                ]}
              >
                {d}
              </Text>
              {(hasRec || hasGoals || hasDebts) ? (
                <View style={styles.dotContainer}>
                  {hasRec ? (
                    <View
                      style={[
                        styles.paymentDot,
                        { backgroundColor: isSelected ? '#FFFFFF' : '#007AFF' },
                      ]}
                    />
                  ) : null}
                  {hasGoals ? (
                    <View
                      style={[
                        styles.paymentDot,
                        { backgroundColor: isSelected ? '#FFFFFF' : '#34C759' },
                      ]}
                    />
                  ) : null}
                  {hasDebts ? (
                    <View
                      style={[
                        styles.paymentDot,
                        { backgroundColor: isSelected ? '#FFFFFF' : '#FF9500' },
                      ]}
                    />
                  ) : null}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {/* Selected Date Breakdown */}
      <View style={styles.selectedDayBox}>
        <Text style={styles.selectedDayHeader}>
          {selectedDateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          {totalSelectedCount > 0 ? ` (${totalSelectedCount} items)` : ''}
        </Text>

        {totalSelectedCount > 0 ? (
          <View style={styles.paymentsList}>
            {/* Recurring Payments */}
            {selectedRecList.map((rec) => {
              const Icon = rec.category ? getCategoryIcon(rec.category.icon) : CalendarIcon;
              const freqLabel = formatFreqLabel(rec.frequency);
              return (
                <View key={`rec-${rec.id}`} style={styles.paymentCardRow}>
                  <View style={[styles.calCategoryIcon, { backgroundColor: (rec.category?.color || '#007AFF') + '20' }]}>
                    <Icon size={18} color={rec.category?.color || '#007AFF'} />
                  </View>
                  <View style={styles.calPaymentInfo}>
                    <Text style={styles.calPaymentName}>{rec.name}</Text>
                    <Text style={styles.calPaymentMeta}>Recurring Payment • {freqLabel}</Text>
                  </View>
                  <Text style={styles.calPaymentAmount}>{formatMoney(rec.amount, currency)}</Text>
                </View>
              );
            })}

            {/* Goals */}
            {selectedGoalsList.map((goal) => {
              const isTargetDate = goal.target_date && goal.target_date.startsWith(selectedDateObj.toISOString().split('T')[0]);
              const progressPct = goal.target_amount > 0 ? Math.min(100, (goal.current_amount / goal.target_amount) * 100) : 0;
              return (
                <View key={`goal-${goal.id}`} style={[styles.paymentCardRow, { borderColor: (goal.color || '#34C759') + '40', borderWidth: 1 }]}>
                  <View style={[styles.calCategoryIcon, { backgroundColor: (goal.color || '#34C759') + '20' }]}>
                    <Target size={18} color={goal.color || '#34C759'} />
                  </View>
                  <View style={styles.calPaymentInfo}>
                    <View style={styles.goalHeaderLine}>
                      <Text style={styles.calPaymentName}>{goal.name}</Text>
                      <Text style={[styles.goalBadgeText, { color: goal.color || '#34C759' }]}>
                        {isTargetDate ? '🎯 Target Deadline' : '💰 Savings Contribution'}
                      </Text>
                    </View>
                    <Text style={styles.calPaymentMeta}>
                      Progress: {formatMoney(goal.current_amount, currency)} / {formatMoney(goal.target_amount, currency)} ({Math.round(progressPct)}%)
                    </Text>
                    <View style={styles.goalProgressTrack}>
                      <View style={[styles.goalProgressFill, { width: `${progressPct}%`, backgroundColor: goal.color || '#34C759' }]} />
                    </View>
                  </View>
                  <Text style={[styles.calPaymentAmount, { color: goal.color || '#34C759' }]}>
                    {isTargetDate ? formatMoney(goal.target_amount, currency) : formatMoney(goal.monthly_contribution, currency)}
                  </Text>
                </View>
              );
            })}

            {/* Peer Debts Dues */}
            {selectedDebtsList.map((debt) => {
              const isLent = debt.type === 'lent';
              const amt = debt.remaining_amount != null ? debt.remaining_amount : debt.amount;
              return (
                <View
                  key={`debt-${debt.id}`}
                  style={[
                    styles.paymentCardRow,
                    { borderColor: isLent ? '#34C75940' : '#FF3B3040', borderWidth: 1 }
                  ]}
                >
                  <View
                    style={[
                      styles.calCategoryIcon,
                      { backgroundColor: isLent ? '#34C75920' : '#FF3B3020' }
                    ]}
                  >
                    {isLent ? (
                      <ArrowDownLeft size={18} color="#34C759" />
                    ) : (
                      <ArrowUpRight size={18} color="#FF3B30" />
                    )}
                  </View>
                  <View style={styles.calPaymentInfo}>
                    <View style={styles.goalHeaderLine}>
                      <Text style={styles.calPaymentName}>
                        {isLent ? `Lent to ${debt.person_name}` : `Borrowed from ${debt.person_name}`}
                      </Text>
                      <Text style={[styles.goalBadgeText, { color: isLent ? '#34C759' : '#FF3B30' }]}>
                        {isLent ? '📥 Collect Due' : '📤 Repay Due'}
                      </Text>
                    </View>
                    <Text style={styles.calPaymentMeta}>
                      {debt.notes || (isLent ? 'Expected collection deadline' : 'Repayment deadline')}
                    </Text>
                  </View>
                  <Text style={[styles.calPaymentAmount, { color: isLent ? '#34C759' : '#FF3B30' }]}>
                    {isLent ? '+' : '-'}{formatMoney(amt, currency)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyDayBox}>
            <Text style={styles.noPaymentsText}>No payments, goals, or peer dues on this date.</Text>
          </View>
        )}

        {/* All Month Events Summary */}
        {allMonthEvents.length > 0 ? (
          <View style={styles.allMonthBox}>
            <Text style={styles.allMonthHeader}>
              All Events in {currentDate.toLocaleDateString('en-US', { month: 'long' })} ({allMonthEvents.length})
            </Text>
            <View style={styles.paymentsList}>
              {allMonthEvents.map(({ day, type, rec, goal, debt }, i) => {
                if (type === 'recurring' && rec) {
                  const Icon = rec.category ? getCategoryIcon(rec.category.icon) : CalendarIcon;
                  return (
                    <View key={`month-rec-${rec.id}-${day}-${i}`} style={styles.monthSummaryRow}>
                      <View style={styles.dateBadge}>
                        <Text style={styles.dateBadgeDay}>{day}</Text>
                        <Text style={styles.dateBadgeMonth}>{currentDate.toLocaleDateString('en-US', { month: 'short' })}</Text>
                      </View>
                      <View style={[styles.calCategoryIcon, { backgroundColor: (rec.category?.color || '#007AFF') + '20' }]}>
                        <Icon size={16} color={rec.category?.color || '#007AFF'} />
                      </View>
                      <View style={styles.calPaymentInfo}>
                        <Text style={styles.calPaymentName}>{rec.name}</Text>
                        <Text style={styles.calPaymentMeta}>Payment • {formatFreqLabel(rec.frequency)}</Text>
                      </View>
                      <Text style={styles.calPaymentAmount}>{formatMoney(rec.amount, currency)}</Text>
                    </View>
                  );
                }

                if (type === 'goal' && goal) {
                  return (
                    <View key={`month-goal-${goal.id}-${day}-${i}`} style={[styles.monthSummaryRow, { backgroundColor: '#F4FBF6' }]}>
                      <View style={[styles.dateBadge, { backgroundColor: (goal.color || '#34C759') + '20' }]}>
                        <Text style={[styles.dateBadgeDay, { color: goal.color || '#34C759' }]}>{day}</Text>
                        <Text style={[styles.dateBadgeMonth, { color: goal.color || '#34C759' }]}>{currentDate.toLocaleDateString('en-US', { month: 'short' })}</Text>
                      </View>
                      <View style={[styles.calCategoryIcon, { backgroundColor: (goal.color || '#34C759') + '20' }]}>
                        <Target size={16} color={goal.color || '#34C759'} />
                      </View>
                      <View style={styles.calPaymentInfo}>
                        <Text style={styles.calPaymentName}>{goal.name}</Text>
                        <Text style={styles.calPaymentMeta}>Savings Goal Target</Text>
                      </View>
                      <Text style={[styles.calPaymentAmount, { color: goal.color || '#34C759' }]}>
                        {formatMoney(goal.target_amount, currency)}
                      </Text>
                    </View>
                  );
                }

                if (type === 'debt' && debt) {
                  const isLent = debt.type === 'lent';
                  const amt = debt.remaining_amount != null ? debt.remaining_amount : debt.amount;
                  return (
                    <View key={`month-debt-${debt.id}-${day}-${i}`} style={[styles.monthSummaryRow, { backgroundColor: isLent ? '#F4FBF6' : '#FFF9F9' }]}>
                      <View style={[styles.dateBadge, { backgroundColor: (isLent ? '#34C759' : '#FF3B30') + '20' }]}>
                        <Text style={[styles.dateBadgeDay, { color: isLent ? '#34C759' : '#FF3B30' }]}>{day}</Text>
                        <Text style={[styles.dateBadgeMonth, { color: isLent ? '#34C759' : '#FF3B30' }]}>{currentDate.toLocaleDateString('en-US', { month: 'short' })}</Text>
                      </View>
                      <View style={[styles.calCategoryIcon, { backgroundColor: (isLent ? '#34C759' : '#FF3B30') + '20' }]}>
                        {isLent ? <ArrowDownLeft size={16} color="#34C759" /> : <ArrowUpRight size={16} color="#FF3B30" />}
                      </View>
                      <View style={styles.calPaymentInfo}>
                        <Text style={styles.calPaymentName}>
                          {isLent ? `Lent to ${debt.person_name}` : `Borrowed from ${debt.person_name}`}
                        </Text>
                        <Text style={styles.calPaymentMeta}>
                          {isLent ? 'Peer Due (Collection)' : 'Peer Due (Repayment)'}
                        </Text>
                      </View>
                      <Text style={[styles.calPaymentAmount, { color: isLent ? '#34C759' : '#FF3B30' }]}>
                        {isLent ? '+' : '-'}{formatMoney(amt, currency)}
                      </Text>
                    </View>
                  );
                }
                return null;
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Card>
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
  const [targetDate, setTargetDate] = useState('');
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
      target_date: targetDate.trim() || null,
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
        <Input label="Target Deadline (YYYY-MM-DD)" value={targetDate} onChangeText={setTargetDate} placeholder="e.g. 2026-12-31" />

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
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#E5E5EA',
    borderRadius: 12,
    padding: 3,
    marginBottom: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  segmentTextActive: {
    color: '#007AFF',
    fontWeight: '700',
  },
  calBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  calBannerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EAF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calBannerTextCol: {
    flex: 1,
  },
  calBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  calBannerSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 1,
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
    color: '#1C1C1E',
  },
  goalDate: {
    fontSize: 12,
    color: '#8E8E93',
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
    color: '#1C1C1E',
  },
  targetAmount: {
    fontSize: 12,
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
    borderRadius: 4,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  percentText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  remainingText: {
    fontSize: 12,
    color: '#8E8E93',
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
    color: '#34C759',
  },
  calSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  calSheetMonthText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  calSheetNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calTodayBtn: {
    backgroundColor: '#EAF3FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 4,
  },
  calTodayBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
  },
  calNavBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
  },
  filterPillScroll: {
    marginBottom: 12,
  },
  filterPillRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  filterPillSelected: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  filterPillTextSelected: {
    color: '#007AFF',
    fontWeight: '700',
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  weekDayText: {
    width: '14%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#8E8E93',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  dayCell: {
    width: '14.28%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayCellSelected: {
    backgroundColor: '#007AFF',
  },
  dayCellToday: {
    backgroundColor: '#EAF3FF',
    borderWidth: 1.5,
    borderColor: '#007AFF',
  },
  dayNumberText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  dayNumberSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dayNumberToday: {
    color: '#007AFF',
    fontWeight: '700',
  },
  dotContainer: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 2,
  },
  paymentDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  selectedDayBox: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  selectedDayHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  emptyDayBox: {
    backgroundColor: '#F2F2F7',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  noPaymentsText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  paymentsList: {
    gap: 8,
  },
  paymentCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    gap: 12,
  },
  calCategoryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calPaymentInfo: {
    flex: 1,
  },
  calPaymentName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  calPaymentMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 1,
  },
  calPaymentAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#007AFF',
  },
  goalHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  goalBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  goalProgressTrack: {
    height: 4,
    backgroundColor: '#E5E5EA',
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  goalProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  allMonthBox: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  allMonthHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  monthSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    gap: 10,
  },
  dateBadge: {
    backgroundColor: '#007AFF1A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
    minWidth: 38,
  },
  dateBadgeDay: {
    fontSize: 15,
    fontWeight: '800',
    color: '#007AFF',
  },
  dateBadgeMonth: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
    textTransform: 'uppercase',
  },
  modalForm: {
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3C3C43',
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
    borderColor: '#1C1C1E',
  },
  contribCenter: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  contribLabel: {
    fontSize: 12,
    color: '#8E8E93',
  },
  contribCurrent: {
    fontSize: 40,
    fontWeight: '800',
    color: '#1C1C1E',
    marginTop: 4,
  },
});
