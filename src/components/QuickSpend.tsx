import { useState, useMemo, useEffect } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import {
  Check,
  Users,
  Calendar,
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  Wallet,
  Sparkles,
} from 'lucide-react-native';
import { addDoc } from 'firebase/firestore';
import { userCollection } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { calculateBudgetSummary } from '@/lib/budget';
import { calculateAccountBalances } from '@/lib/accounts';
import { formatMoney } from '@/lib/currencies';
import { getCategoryIcon } from '@/lib/categories';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { sendNotification } from '@/lib/notifications';
import type { PaymentMethod, DebtType } from '@/types';

type QuickSpendProps = {
  open: boolean;
  onClose: () => void;
};

type TransactionMode = 'expense' | 'income' | 'split' | 'lend';
type DateSelection = 'today' | 'yesterday' | 'custom';

type SplitFriend = {
  id: string;
  name: string;
  amount: string;
};

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'upi', label: 'UPI / Bank' },
  { value: 'cash', label: 'Cash' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'card', label: 'Credit Card' },
];

const QUICK_AMOUNTS = [50, 100, 200, 500];

const INCOME_QUICK_SOURCES = [
  'Salary',
  'Money Returned',
  'Freelance',
  'Refund',
  'Gift',
  'Cashback',
  'Other',
];

const CURRENCIES_REF: Record<string, string> = {
  USD: '$', INR: '₹', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$', SGD: 'S$', AED: 'AED', NPR: 'रू',
};

function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCurrentTimeString() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function QuickSpend({ open, onClose }: QuickSpendProps) {
  const { user, profile } = useAuth();
  const {
    categories,
    transactions,
    recurring,
    debts,
    refreshTransactions,
    refreshDebts,
    loading: dataLoading,
  } = useWorkspaceData();

  // Mode: Expense | Income | Split | Lend
  const [mode, setMode] = useState<TransactionMode>('expense');
  const primaryCurrency = profile?.currency ?? 'INR';
  const secondaryCurrencies = profile?.secondary_currencies ?? [];
  const [activeCurrency, setActiveCurrency] = useState<string>(primaryCurrency);

  // Keep activeCurrency synced if QuickSpend mounts before profile loads or primary currency changes
  useEffect(() => {
    setActiveCurrency(primaryCurrency);
  }, [primaryCurrency]);

  // Core fields
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [customWalletName, setCustomWalletName] = useState<string>('');

  // Date & Time
  const [dateSelection, setDateSelection] = useState<DateSelection>('today');
  const [customDate, setCustomDate] = useState(getTodayString());
  const [customTime, setCustomTime] = useState(getCurrentTimeString());

  // Split mode state
  const [splitFriends, setSplitFriends] = useState<SplitFriend[]>([
    { id: '1', name: '', amount: '' },
  ]);

  // Lend / Borrow mode state
  const [lendType, setLendType] = useState<DebtType>('lent');
  const [peerName, setPeerName] = useState('');
  const [peerDueDate, setPeerDueDate] = useState('');
  const [peerNotes, setPeerNotes] = useState('');

  // Optional impulse / mood purchase flag
  const [isMoodPurchase, setIsMoodPurchase] = useState(false);

  // UI status
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const currencySymbol = CURRENCIES_REF[activeCurrency] ?? activeCurrency;
  const parsedTotal = parseFloat(amount) || 0;

  // Split calculations
  const splitStats = useMemo(() => {
    let friendsTotal = 0;
    splitFriends.forEach((f) => {
      friendsTotal += parseFloat(f.amount) || 0;
    });
    const yourShare = Math.max(0, parsedTotal - friendsTotal);
    return { friendsTotal, yourShare };
  }, [parsedTotal, splitFriends]);

  // Live daily budget impact preview (only for today's expense / split)
  const budgetSummary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions, debts) : null),
    [profile, recurring, transactions, debts]
  );

  const accountBalances = useMemo(
    () => (profile ? calculateAccountBalances(profile, transactions, categories) : null),
    [profile, transactions, categories]
  );

  const creditCardPreview = useMemo(() => {
    if (!profile || !accountBalances || paymentMethod !== 'card') return null;
    if (mode !== 'expense' && mode !== 'split') return null;
    const card = accountBalances.creditCard;
    if (card.limit <= 0) return null;
    const effectiveAmount = mode === 'split' ? splitStats.yourShare : parsedTotal;
    if (effectiveAmount <= 0) return null;

    const newUsed = card.used + effectiveAmount;
    const newPct = Math.round((newUsed / card.limit) * 100);
    const overSafe = newUsed > card.safeCapAmount + 0.01;
    const overLimit = newUsed > card.limit + 0.01;
    return {
      isOver: overSafe,
      text: overLimit
        ? `Credit card: ${Math.round(card.percentUsed)}% → ${newPct}% (EXCEEDS ${formatMoney(card.limit, profile.currency)} limit!)`
        : overSafe
        ? `Credit card: ${Math.round(card.percentUsed)}% → ${newPct}% (over ${card.capPercent}% safe cap)`
        : `Credit card: ${Math.round(card.percentUsed)}% → ${newPct}% used (within ${card.capPercent}% cap)`,
    };
  }, [profile, accountBalances, paymentMethod, mode, splitStats.yourShare, parsedTotal]);

  const impactPreview = useMemo(() => {
    if (!profile || !budgetSummary || dateSelection !== 'today') return null;
    if (activeCurrency !== primaryCurrency) return null;
    if (mode !== 'expense' && mode !== 'split') return null;
    const effectiveAmount = mode === 'split' ? splitStats.yourShare : parsedTotal;
    if (effectiveAmount <= 0) return null;

    const newSpentToday = budgetSummary.spentToday + effectiveAmount;
    const newRemainingToday = budgetSummary.todayDailyBudget - newSpentToday;
    const currency = profile.currency;

    if (newRemainingToday >= 0) {
      return {
        isOver: false,
        text: `After this: ${formatMoney(newRemainingToday, currency)} left in today's budget`,
      };
    }

    const overBy = Math.abs(newRemainingToday);
    const daysAfterToday = Math.max(
      0,
      (budgetSummary.isSalaryCredited ? budgetSummary.daysRemaining : (budgetSummary.daysUntilSalary || budgetSummary.daysRemaining)) - 1
    );
    const poolAfter = budgetSummary.isSalaryCredited
      ? budgetSummary.safeToSpend - effectiveAmount
      : Math.max(0, budgetSummary.currentBalance - effectiveAmount);
    const nextDailyCap = daysAfterToday > 0 ? Math.max(0, poolAfter / daysAfterToday) : Math.max(0, poolAfter);

    return {
      isOver: true,
      text: daysAfterToday > 0
        ? `Over today's cap by ${formatMoney(overBy, currency)} → ${formatMoney(nextDailyCap, currency)}/day for remaining ${daysAfterToday}d`
        : `Over today's cap by ${formatMoney(overBy, currency)}`,
    };
  }, [profile, budgetSummary, dateSelection, mode, parsedTotal, splitStats.yourShare, activeCurrency, primaryCurrency]);

  function handleSplitEqually() {
    if (!parsedTotal || parsedTotal <= 0) return;
    const count = splitFriends.length + 1; // friends + you
    const equalShare = (parsedTotal / count).toFixed(2);
    setSplitFriends(
      splitFriends.map((f) => ({
        ...f,
        amount: equalShare,
      }))
    );
  }

  function addSplitFriend() {
    setSplitFriends((prev) => [
      ...prev,
      { id: Date.now().toString(), name: '', amount: '' },
    ]);
  }

  function removeSplitFriend(id: string) {
    if (splitFriends.length <= 1) {
      setSplitFriends([{ id: '1', name: '', amount: '' }]);
      return;
    }
    setSplitFriends((prev) => prev.filter((f) => f.id !== id));
  }

  function updateSplitFriend(id: string, field: 'name' | 'amount', value: string) {
    setSplitFriends((prev) =>
      prev.map((f) => (f.id === id ? { ...f, [field]: value } : f))
    );
  }

  function constructTransactionDate(): string {
    let datePart = getTodayString();
    if (dateSelection === 'yesterday') {
      datePart = getYesterdayString();
    } else if (dateSelection === 'custom') {
      datePart = customDate.trim() || getTodayString();
    }
    const timePart = customTime.trim() || getCurrentTimeString();
    try {
      const combined = new Date(`${datePart}T${timePart}:00`);
      if (!isNaN(combined.getTime())) {
        return combined.toISOString();
      }
    } catch {
      // Fallback to current timestamp if custom date/time input is invalid
    }
    return new Date().toISOString();
  }

  async function handleSubmit() {
    if (!user || !profile) return;
    if (!parsedTotal || parsedTotal <= 0) return;

    setSubmitting(true);
    const txnDate = constructTransactionDate();
    const now = new Date().toISOString();

    try {
      if (mode === 'expense') {
        const chosenWallet =
          paymentMethod === 'wallet'
            ? (profile.wallet_balances ?? []).find((w) => w.id === selectedWalletId)
            : undefined;
        await addDoc(userCollection(user.uid, 'transactions'), {
          user_id: user.uid,
          amount: parsedTotal,
          currency: chosenWallet?.currency || activeCurrency,
          type: 'expense',
          category_id: categoryId || null,
          merchant: merchant.trim() || null,
          description: null,
          payment_method: paymentMethod,
          wallet_id: chosenWallet?.id ?? null,
          wallet_name:
            paymentMethod === 'wallet'
              ? chosenWallet?.name ?? (customWalletName.trim() || null)
              : null,
          source: 'manual',
          date: txnDate,
          notes: null,
          is_mood_purchase: isMoodPurchase,
          created_at: now,
          updated_at: now,
        });

        sendNotification(
          'Expense Logged 💳',
          `Recorded ${formatMoney(parsedTotal, profile.currency)}${merchant.trim() ? ' at ' + merchant.trim() : ''}`
        );
        setSuccessMessage(`${formatMoney(parsedTotal, profile.currency)} • ${merchant || 'Expense'}`);
      } else if (mode === 'income') {
        await addDoc(userCollection(user.uid, 'transactions'), {
          user_id: user.uid,
          amount: parsedTotal,
          currency: activeCurrency,
          type: 'income',
          category_id: null,
          merchant: merchant.trim() || 'Income',
          description: 'Income received',
          payment_method: paymentMethod,
          source: 'manual',
          date: txnDate,
          notes: null,
          is_mood_purchase: isMoodPurchase,
          created_at: now,
          updated_at: now,
        });

        sendNotification(
          'Income Logged 💰',
          `Received ${formatMoney(parsedTotal, profile.currency)}${merchant.trim() ? ' from ' + merchant.trim() : ''}`
        );
        setSuccessMessage(`+${formatMoney(parsedTotal, profile.currency)} • ${merchant || 'Income'}`);
      } else if (mode === 'split') {
        const validShares = splitFriends
          .filter((f) => f.name.trim() && parseFloat(f.amount) > 0)
          .map((f) => ({
            person_name: f.name.trim(),
            amount: parseFloat(f.amount),
            settled: false,
          }));

        // 1. Record the full paid expense transaction with split metadata
        const txnRef = await addDoc(userCollection(user.uid, 'transactions'), {
          user_id: user.uid,
          amount: parsedTotal,
          currency: activeCurrency,
          type: 'expense',
          category_id: categoryId || null,
          merchant: merchant.trim() || 'Split Expense',
          description: `Split with ${validShares.map((s) => s.person_name).join(', ') || 'friends'}`,
          payment_method: paymentMethod,
          source: 'manual',
          date: txnDate,
          is_split: true,
          user_share: splitStats.yourShare,
          split_shares: validShares,
          notes: `Total bill ${formatMoney(parsedTotal, profile.currency)}. Your share ${formatMoney(splitStats.yourShare, profile.currency)}.`,
          created_at: now,
          updated_at: now,
        });

        // 2. Automatically create Debts (You are owed) for each friend
        for (const share of validShares) {
          await addDoc(userCollection(user.uid, 'debts'), {
            user_id: user.uid,
            person_name: share.person_name,
            amount: share.amount,
            remaining_amount: share.amount,
            type: 'lent',
            status: 'pending',
            due_date: null,
            transaction_id: txnRef.id,
            notes: `Split bill: ${merchant.trim() || 'Shared Expense'} (${formatMoney(share.amount, profile.currency)})`,
            created_at: now,
            updated_at: now,
          });
        }

        refreshDebts();
        sendNotification(
          'Split Bill Logged 👥',
          `Bill ${formatMoney(parsedTotal, profile.currency)}. ${formatMoney(splitStats.friendsTotal, profile.currency)} pending recovery from friends.`
        );
        setSuccessMessage(`Split Logged • Your share ${formatMoney(splitStats.yourShare, profile.currency)}`);
      } else if (mode === 'lend') {
        const pName = peerName.trim() || (lendType === 'lent' ? 'Friend' : 'Lender');

        // 1. Record in Debts collection
        await addDoc(userCollection(user.uid, 'debts'), {
          user_id: user.uid,
          person_name: pName,
          amount: parsedTotal,
          remaining_amount: parsedTotal,
          type: lendType,
          status: 'pending',
          due_date: peerDueDate.trim() || null,
          notes: peerNotes.trim() || null,
          created_at: now,
          updated_at: now,
        });

        // 2. Also record cash movement in transactions
        await addDoc(userCollection(user.uid, 'transactions'), {
          user_id: user.uid,
          amount: parsedTotal,
          currency: activeCurrency,
          type: lendType === 'lent' ? 'expense' : 'income',
          category_id: null,
          merchant: lendType === 'lent' ? `Lent to ${pName}` : `Borrowed from ${pName}`,
          description: lendType === 'lent' ? 'Money lent to peer (Due)' : 'Money borrowed from peer (Due)',
          payment_method: paymentMethod,
          source: 'manual',
          date: txnDate,
          notes: peerNotes.trim() || null,
          created_at: now,
          updated_at: now,
        });

        refreshDebts();
        sendNotification(
          lendType === 'lent' ? 'Money Lent 🤝' : 'Money Borrowed 📥',
          lendType === 'lent'
            ? `${pName} owes you ${formatMoney(parsedTotal, profile.currency)}`
            : `You owe ${pName} ${formatMoney(parsedTotal, profile.currency)}`
        );
        setSuccessMessage(
          lendType === 'lent'
            ? `Lent ${formatMoney(parsedTotal, profile.currency)} to ${pName}`
            : `Borrowed ${formatMoney(parsedTotal, profile.currency)} from ${pName}`
        );
      }
    } catch (err) {
      console.error('Failed to log entry:', err);
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      resetForm();
      onClose();
    }, 1100);

    refreshTransactions();
  }

  function resetForm() {
    setAmount('');
    setMerchant('');
    setCategoryId('');
    setPaymentMethod('upi');
    setSelectedWalletId('');
    setCustomWalletName('');
    setDateSelection('today');
    setCustomDate(getTodayString());
    setCustomTime(getCurrentTimeString());
    setSplitFriends([{ id: '1', name: '', amount: '' }]);
    setPeerName('');
    setPeerDueDate('');
    setPeerNotes('');
    setIsMoodPurchase(false);
    setActiveCurrency(primaryCurrency);
    setMode('expense');
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Transaction" heightPercent="88%">
      {success ? (
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Check color="#34C759" size={32} />
          </View>
          <Text style={styles.successTitle}>Successfully Recorded</Text>
          <Text style={styles.successSubtitle}>{successMessage}</Text>
        </View>
      ) : (
        <View style={styles.formContainer}>
          {/* ── Transaction Mode Tabs ── */}
          <View style={styles.modeTabBar}>
            <View style={styles.modeTabRow}>
              <Pressable
                onPress={() => setMode('expense')}
                style={[styles.modeTab, mode === 'expense' && styles.modeTabActiveExpense]}
              >
                <Receipt size={16} color={mode === 'expense' ? '#FF3B30' : '#8E8E93'} />
                <Text style={[styles.modeTabText, mode === 'expense' && styles.modeTabTextActiveExpense]}>
                  Expense
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setMode('income')}
                style={[styles.modeTab, mode === 'income' && styles.modeTabActiveIncome]}
              >
                <ArrowDownLeft size={16} color={mode === 'income' ? '#34C759' : '#8E8E93'} />
                <Text style={[styles.modeTabText, mode === 'income' && styles.modeTabTextActiveIncome]}>
                  Income
                </Text>
              </Pressable>
            </View>

            <View style={styles.modeTabRow}>
              <Pressable
                onPress={() => setMode('split')}
                style={[styles.modeTab, mode === 'split' && styles.modeTabActiveSplit]}
              >
                <Users size={16} color={mode === 'split' ? '#5856D6' : '#8E8E93'} />
                <Text style={[styles.modeTabText, mode === 'split' && styles.modeTabTextActiveSplit]}>
                  Split
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setMode('lend')}
                style={[styles.modeTab, mode === 'lend' && styles.modeTabActiveLend]}
              >
                <Wallet size={16} color={mode === 'lend' ? '#FF9500' : '#8E8E93'} />
                <Text style={[styles.modeTabText, mode === 'lend' && styles.modeTabTextActiveLend]}>
                  Lend / Borrow
                </Text>
              </Pressable>
            </View>
          </View>

          {/* ── Primary / Secondary Currency Toggle ── */}
          {secondaryCurrencies.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {[primaryCurrency, ...secondaryCurrencies].map((code) => {
                const selected = activeCurrency === code;
                const isPrimary = code === primaryCurrency;
                return (
                  <Pressable
                    key={code}
                    onPress={() => {
                      setActiveCurrency(code);
                      setSelectedWalletId('');
                    }}
                    style={[
                      styles.datePill,
                      selected && styles.datePillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.datePillText,
                        selected && styles.datePillTextActive,
                      ]}
                    >
                      {isPrimary ? `${code} (Primary)` : code}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* ── Amount Section ── */}
          <View style={styles.amountSection}>
            <View style={styles.amountInputRow}>
              <Text style={styles.currencySymbol}>{currencySymbol}</Text>
              <TextInput
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#8E8E93"
                value={amount}
                onChangeText={setAmount}
                style={styles.amountInput}
              />
            </View>

            <View style={styles.quickAmountsRow}>
              {QUICK_AMOUNTS.map((q) => (
                <Pressable
                  key={q}
                  onPress={() => setAmount(String((parseFloat(amount) || 0) + q))}
                  style={styles.quickAmountBtn}
                >
                  <Text style={styles.quickAmountText}>+{q}</Text>
                </Pressable>
              ))}
            </View>

            {impactPreview ? (
              <View style={[styles.impactPill, impactPreview.isOver ? styles.impactPillOver : styles.impactPillOk]}>
                <Text style={[styles.impactPillText, impactPreview.isOver ? styles.impactPillTextOver : styles.impactPillTextOk]}>
                  {impactPreview.text}
                </Text>
              </View>
            ) : null}
          </View>

          {/* ── Date & Time Section ── */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Calendar size={15} color="#8E8E93" />
                <Text style={styles.sectionLabel}>Date & Time</Text>
              </View>
            </View>
            <View style={styles.datePillsRow}>
              <Pressable
                onPress={() => setDateSelection('today')}
                style={[styles.datePill, dateSelection === 'today' && styles.datePillActive]}
              >
                <Text style={[styles.datePillText, dateSelection === 'today' && styles.datePillTextActive]}>
                  Today
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setDateSelection('yesterday')}
                style={[styles.datePill, dateSelection === 'yesterday' && styles.datePillActive]}
              >
                <Text style={[styles.datePillText, dateSelection === 'yesterday' && styles.datePillTextActive]}>
                  Yesterday
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setDateSelection('custom')}
                style={[styles.datePill, dateSelection === 'custom' && styles.datePillActive]}
              >
                <Text style={[styles.datePillText, dateSelection === 'custom' && styles.datePillTextActive]}>
                  Custom Date
                </Text>
              </Pressable>
            </View>

            {dateSelection === 'custom' ? (
              <View style={styles.customDateInputsRow}>
                <View style={{ flex: 1.4 }}>
                  <Text style={styles.subFieldLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput
                    value={customDate}
                    onChangeText={setCustomDate}
                    placeholder="2026-10-18"
                    placeholderTextColor="#8E8E93"
                    style={styles.dateSubInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subFieldLabel}>Time (HH:MM)</Text>
                  <TextInput
                    value={customTime}
                    onChangeText={setCustomTime}
                    placeholder="14:30"
                    placeholderTextColor="#8E8E93"
                    style={styles.dateSubInput}
                  />
                </View>
              </View>
            ) : null}
          </View>

          {/* ── MODE SPECIFIC FIELDS ── */}

          {/* 1. EXPENSE MODE */}
          {mode === 'expense' ? (
            <>
              <TextInput
                placeholder="What did you buy? (e.g. Starbucks, Groceries)"
                placeholderTextColor="#8E8E93"
                value={merchant}
                onChangeText={setMerchant}
                style={styles.input}
              />

              <Pressable
                onPress={() => setIsMoodPurchase((prev) => !prev)}
                style={[styles.moodToggle, isMoodPurchase && styles.moodToggleActive]}
              >
                <Sparkles size={15} color={isMoodPurchase ? '#FF9500' : '#8E8E93'} />
                <Text style={[styles.moodToggleText, isMoodPurchase && styles.moodToggleTextActive]}>
                  {isMoodPurchase ? 'Marked as mood / impulse purchase' : 'Mark as mood / impulse purchase'}
                </Text>
              </Pressable>

              {/* Category */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Category</Text>
                {dataLoading ? (
                  <ActivityIndicator size="small" color="#007AFF" style={styles.loadingIndicator} />
                ) : categories.length === 0 ? (
                  <Text style={styles.emptyHint}>No categories yet — add some in Budget.</Text>
                ) : (
                  <View style={styles.grid}>
                    {categories.map((cat) => {
                      const Icon = getCategoryIcon(cat.icon);
                      const selected = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => setCategoryId(selected ? '' : cat.id)}
                          style={[styles.gridItem, selected && styles.gridItemSelected]}
                        >
                          <View style={[styles.categoryIconCircle, { backgroundColor: cat.color + '20' }]}>
                            <Icon size={16} color={cat.color} />
                          </View>
                          <Text style={[styles.gridItemLabel, selected && styles.gridItemLabelSelected]} numberOfLines={1}>
                            {cat.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </>
          ) : null}

          {/* 2. INCOME MODE */}
          {mode === 'income' ? (
            <>
              <TextInput
                placeholder="Source / Payer (e.g. Salary, Money returned, Freelance)"
                placeholderTextColor="#8E8E93"
                value={merchant}
                onChangeText={setMerchant}
                style={styles.input}
              />

              {/* Income quick tags */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Quick Source Tags</Text>
                <View style={styles.incomeTagsRow}>
                  {INCOME_QUICK_SOURCES.map((src) => {
                    const active = merchant === src;
                    return (
                      <Pressable
                        key={src}
                        onPress={() => setMerchant(src)}
                        style={[styles.incomeTag, active && styles.incomeTagActive]}
                      >
                        <Text style={[styles.incomeTagText, active && styles.incomeTagTextActive]}>
                          {src}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </>
          ) : null}

          {/* 3. SPLIT MODE */}
          {mode === 'split' ? (
            <>
              <TextInput
                placeholder="What was this bill for? (e.g. Team Dinner, Airbnb)"
                placeholderTextColor="#8E8E93"
                value={merchant}
                onChangeText={setMerchant}
                style={styles.input}
              />

              {/* Friends Breakdown */}
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionLabel}>Friends Splitting With You</Text>
                  <Pressable onPress={handleSplitEqually} style={styles.splitEquallyBtn}>
                    <Text style={styles.splitEquallyText}>Split Equally</Text>
                  </Pressable>
                </View>

                {splitFriends.map((friend, idx) => (
                  <View key={friend.id} style={styles.splitFriendRow}>
                    <TextInput
                      placeholder={`Friend #${idx + 1} Name`}
                      placeholderTextColor="#8E8E93"
                      value={friend.name}
                      onChangeText={(val) => updateSplitFriend(friend.id, 'name', val)}
                      style={[styles.input, { flex: 2, marginRight: 8 }]}
                    />
                    <View style={styles.splitAmountBox}>
                      <Text style={styles.splitCurrencySym}>{currencySymbol}</Text>
                      <TextInput
                        placeholder="0"
                        keyboardType="numeric"
                        placeholderTextColor="#8E8E93"
                        value={friend.amount}
                        onChangeText={(val) => updateSplitFriend(friend.id, 'amount', val)}
                        style={styles.splitAmountInput}
                      />
                    </View>
                    <Pressable
                      onPress={() => removeSplitFriend(friend.id)}
                      style={styles.removeFriendBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Trash2 size={16} color="#FF3B30" />
                    </Pressable>
                  </View>
                ))}

                <Pressable onPress={addSplitFriend} style={styles.addFriendBtn}>
                  <Plus size={16} color="#5856D6" />
                  <Text style={styles.addFriendText}>Add Another Person</Text>
                </Pressable>

                {/* Live Split Summary Breakdown Card */}
                <View style={styles.splitSummaryCard}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Total Bill Paid by You</Text>
                    <Text style={styles.summaryValueBold}>
                      {formatMoney(parsedTotal, profile?.currency ?? 'USD')}
                    </Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Friends Owe You (Pending Recovery)</Text>
                    <Text style={styles.summaryValueOwed}>
                      {formatMoney(splitStats.friendsTotal, profile?.currency ?? 'USD')}
                    </Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabelFinal}>Your Net Expense</Text>
                    <Text style={styles.summaryValueFinal}>
                      {formatMoney(splitStats.yourShare, profile?.currency ?? 'USD')}
                    </Text>
                  </View>
                  <Text style={styles.summaryNote}>
                    💡 Friends' shares will be automatically tracked in Friends & Family Dues until recovered.
                  </Text>
                </View>
              </View>

              {/* Category for the overall bill */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Bill Category</Text>
                <View style={styles.grid}>
                  {categories.map((cat) => {
                    const Icon = getCategoryIcon(cat.icon);
                    const selected = categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setCategoryId(selected ? '' : cat.id)}
                        style={[styles.gridItem, selected && styles.gridItemSelected]}
                      >
                        <View style={[styles.categoryIconCircle, { backgroundColor: cat.color + '20' }]}>
                          <Icon size={16} color={cat.color} />
                        </View>
                        <Text style={[styles.gridItemLabel, selected && styles.gridItemLabelSelected]} numberOfLines={1}>
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </>
          ) : null}

          {/* 4. LEND / BORROW MODE */}
          {mode === 'lend' ? (
            <>
              {/* Lent vs Borrowed Selector */}
              <View style={styles.lendSubtypeRow}>
                <Pressable
                  onPress={() => setLendType('lent')}
                  style={[styles.lendSubtypeBtn, lendType === 'lent' && styles.lendSubtypeBtnActiveLent]}
                >
                  <ArrowDownLeft size={16} color={lendType === 'lent' ? '#34C759' : '#8E8E93'} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lendSubtypeTitle, lendType === 'lent' && styles.lendSubtypeTitleActiveLent]}>
                      I Lent Money
                    </Text>
                    <Text style={styles.lendSubtypeSub}>They will pay me back</Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => setLendType('borrowed')}
                  style={[styles.lendSubtypeBtn, lendType === 'borrowed' && styles.lendSubtypeBtnActiveBorrowed]}
                >
                  <ArrowUpRight size={16} color={lendType === 'borrowed' ? '#FF3B30' : '#8E8E93'} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lendSubtypeTitle, lendType === 'borrowed' && styles.lendSubtypeTitleActiveBorrowed]}>
                      I Borrowed
                    </Text>
                    <Text style={styles.lendSubtypeSub}>I need to repay them</Text>
                  </View>
                </Pressable>
              </View>

              <TextInput
                placeholder={lendType === 'lent' ? "Who did you lend to? (Person's name)" : "Who lent you money? (Person's name)"}
                placeholderTextColor="#8E8E93"
                value={peerName}
                onChangeText={setPeerName}
                style={styles.input}
              />

              <TextInput
                placeholder="Expected due date (YYYY-MM-DD, optional)"
                placeholderTextColor="#8E8E93"
                value={peerDueDate}
                onChangeText={setPeerDueDate}
                style={styles.input}
              />

              <TextInput
                placeholder="Reason or notes (optional)"
                placeholderTextColor="#8E8E93"
                value={peerNotes}
                onChangeText={setPeerNotes}
                style={styles.input}
              />
            </>
          ) : null}

          {/* ── Payment Method (for all modes) ── */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {mode === 'income' ? 'Received In' : 'Paid Using'}
            </Text>
            <View style={styles.grid}>
              {PAYMENT_METHODS.map((pm) => {
                const selected = paymentMethod === pm.value;
                return (
                  <Pressable
                    key={pm.value}
                    onPress={() => setPaymentMethod(pm.value)}
                    style={[styles.pmGridItem, selected && styles.pmGridItemSelected]}
                  >
                    <Text style={[styles.pmText, selected && styles.pmTextSelected]}>
                      {pm.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {paymentMethod === 'wallet' ? (
              <View style={{ marginTop: 8, gap: 8 }}>
                {(profile?.wallet_balances ?? []).length > 0 ? (
                  <View style={styles.incomeTagsRow}>
                    {(profile?.wallet_balances ?? []).map((w) => {
                      const active = selectedWalletId === w.id;
                      return (
                        <Pressable
                          key={w.id}
                          onPress={() => {
                            setSelectedWalletId(w.id);
                            if (w.currency) setActiveCurrency(w.currency);
                          }}
                          style={[styles.incomeTag, active && styles.incomeTagActive]}
                        >
                          <Text style={[styles.incomeTagText, active && styles.incomeTagTextActive]}>
                            {w.currency && w.currency !== profile?.currency
                              ? `${w.name} (${w.currency})`
                              : w.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <TextInput
                    placeholder="Wallet name (e.g. Paytm Wallet, Amazon Pay)"
                    placeholderTextColor="#8E8E93"
                    value={customWalletName}
                    onChangeText={setCustomWalletName}
                    style={styles.input}
                  />
                )}
              </View>
            ) : null}

            {creditCardPreview ? (
              <View style={[styles.impactPill, creditCardPreview.isOver ? styles.impactPillOver : styles.impactPillOk]}>
                <Text style={[styles.impactPillText, creditCardPreview.isOver ? styles.impactPillTextOver : styles.impactPillTextOk]}>
                  {creditCardPreview.text}
                </Text>
              </View>
            ) : null}
          </View>

          {/* ── Submit Button ── */}
          <Button
            onPress={handleSubmit}
            fullWidth
            size="lg"
            loading={submitting}
            disabled={submitting || !parsedTotal}
            style={
              mode === 'income'
                ? styles.submitBtnIncome
                : mode === 'split'
                ? styles.submitBtnSplit
                : mode === 'lend'
                ? styles.submitBtnLend
                : undefined
            }
          >
            {mode === 'expense'
              ? 'Log Expense'
              : mode === 'income'
              ? 'Log Income'
              : mode === 'split'
              ? `Log Split (${formatMoney(parsedTotal, profile?.currency ?? 'USD')})`
              : lendType === 'lent'
              ? 'Record Loan (You are owed)'
              : 'Record Borrowing (You owe)'}
          </Button>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    gap: 16,
    minHeight: 320,
  },
  modeTabBar: {
    backgroundColor: '#F2F2F7',
    borderRadius: 14,
    padding: 4,
    gap: 8,
  },
  modeTabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    minHeight: 42,
    gap: 8,
  },
  modeTabActiveExpense: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabActiveIncome: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabActiveSplit: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabActiveLend: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  modeTabTextActiveExpense: {
    color: '#FF3B30',
  },
  modeTabTextActiveIncome: {
    color: '#34C759',
  },
  modeTabTextActiveSplit: {
    color: '#5856D6',
  },
  modeTabTextActiveLend: {
    color: '#FF9500',
  },
  loadingIndicator: {
    marginVertical: 12,
    alignSelf: 'flex-start',
  },
  emptyHint: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  successContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E7F9ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  successSubtitle: {
    fontSize: 15,
    color: '#8E8E93',
    marginTop: 4,
    textAlign: 'center',
  },
  amountSection: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySymbol: {
    fontSize: 40,
    fontWeight: '700',
    color: '#8E8E93',
    marginRight: 4,
  },
  amountInput: {
    fontSize: 40,
    fontWeight: '800',
    color: '#1C1C1E',
    minWidth: 120,
    textAlign: 'center',
  },
  quickAmountsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  quickAmountBtn: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  quickAmountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1C1C1E',
  },
  section: {
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3C3C43',
  },
  datePillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  datePill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 10,
    paddingVertical: 8,
  },
  datePillActive: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007AFF',
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  datePillTextActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  customDateInputsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  subFieldLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 4,
    fontWeight: '500',
  },
  dateSubInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: '#1C1C1E',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridItem: {
    width: '23%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 4,
  },
  gridItemSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#EAF3FF',
  },
  categoryIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridItemLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
    textAlign: 'center',
  },
  gridItemLabelSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  pmGridItem: {
    flex: 1,
    minWidth: '22%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    paddingVertical: 8,
  },
  pmGridItemSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#EAF3FF',
  },
  pmText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  pmTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  incomeTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  incomeTag: {
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  incomeTagActive: {
    backgroundColor: '#E7F9ED',
    borderColor: '#34C759',
  },
  incomeTagText: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  incomeTagTextActive: {
    color: '#34C759',
    fontWeight: '700',
  },
  splitFriendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  splitAmountBox: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    paddingHorizontal: 8,
    marginRight: 8,
  },
  splitCurrencySym: {
    fontSize: 15,
    color: '#8E8E93',
    fontWeight: '600',
    marginRight: 4,
  },
  splitAmountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1C1C1E',
    fontWeight: '600',
  },
  removeFriendBtn: {
    padding: 8,
  },
  addFriendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#5856D6',
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: '#F5F5FF',
    marginTop: 4,
    marginBottom: 12,
  },
  addFriendText: {
    fontSize: 12,
    color: '#5856D6',
    fontWeight: '600',
  },
  splitEquallyBtn: {
    backgroundColor: '#F5F5FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D8D6FF',
  },
  splitEquallyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5856D6',
  },
  splitSummaryCard: {
    backgroundColor: '#F9F9FC',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6E6E73',
  },
  summaryValueBold: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  summaryValueOwed: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FF9500',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 4,
  },
  summaryLabelFinal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  summaryValueFinal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#007AFF',
  },
  summaryNote: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
    lineHeight: 15,
  },
  lendSubtypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  lendSubtypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    padding: 12,
  },
  lendSubtypeBtnActiveLent: {
    backgroundColor: '#E7F9ED',
    borderColor: '#34C759',
  },
  lendSubtypeBtnActiveBorrowed: {
    backgroundColor: '#FFECEB',
    borderColor: '#FF3B30',
  },
  lendSubtypeTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  lendSubtypeTitleActiveLent: {
    color: '#34C759',
    fontWeight: '700',
  },
  lendSubtypeTitleActiveBorrowed: {
    color: '#FF3B30',
    fontWeight: '700',
  },
  lendSubtypeSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  submitBtnIncome: {
    backgroundColor: '#34C759',
  },
  submitBtnSplit: {
    backgroundColor: '#5856D6',
  },
  submitBtnLend: {
    backgroundColor: '#FF9500',
  },
  impactPill: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'stretch',
  },
  impactPillOk: {
    backgroundColor: '#E7F9ED',
    borderColor: '#B8EBC7',
  },
  impactPillOver: {
    backgroundColor: '#FFECEB',
    borderColor: '#FFCCC7',
  },
  impactPillText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  impactPillTextOk: {
    color: '#1E8E3E',
  },
  impactPillTextOver: {
    color: '#D93025',
  },
  moodToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  moodToggleActive: {
    backgroundColor: '#FFF4E5',
    borderColor: '#FF9500',
  },
  moodToggleText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6E6E73',
  },
  moodToggleTextActive: {
    color: '#C77000',
    fontWeight: '600',
  },
});
