import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Check } from 'lucide-react-native';
import { addDoc } from 'firebase/firestore';
import { userCollection } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { formatMoney } from '@/lib/currencies';
import { getCategoryIcon } from '@/lib/categories';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { sendNotification } from '@/lib/notifications';
import type { PaymentMethod } from '@/types';

type QuickSpendProps = {
  open: boolean;
  onClose: () => void;
};

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank' },
];

const QUICK_AMOUNTS = [50, 100, 200, 500];

const CURRENCIES_REF: Record<string, string> = {
  USD: '$', INR: '₹', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$', SGD: 'S$', AED: 'AED', NPR: 'रू',
};

export function QuickSpend({ open, onClose }: QuickSpendProps) {
  const { user, profile } = useAuth();
  const { categories, refreshTransactions, loading: dataLoading } = useWorkspaceData();
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit() {
    if (!user || !profile) return;
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;

    setSubmitting(true);
    const now = new Date().toISOString();
    try {
      await addDoc(userCollection(user.uid, 'transactions'), {
        user_id: user.uid,
        amount: amt,
        currency: profile.currency,
        type: 'expense',
        category_id: categoryId || null,
        merchant: merchant.trim() || null,
        description: null,
        payment_method: paymentMethod,
        source: 'manual',
        date: now,
        notes: null,
        created_at: now,
        updated_at: now,
      });

      sendNotification(
        'Expense Logged 💳',
        `Recorded ${formatMoney(amt, profile.currency)}${merchant.trim() ? ' at ' + merchant.trim() : ''}`
      );
    } catch (err) {
      console.error('Failed to add transaction:', err);
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      resetForm();
      onClose();
    }, 900);

    refreshTransactions();
  }

  function resetForm() {
    setAmount('');
    setMerchant('');
    setCategoryId('');
    setPaymentMethod('upi');
  }

  const currencySymbol = profile ? (CURRENCIES_REF[profile.currency] ?? '$') : '$';

  return (
    <Modal open={open} onClose={onClose} title="Quick Spend" heightPercent="75%">
      {success ? (
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Check color="#34C759" size={32} />
          </View>
          <Text style={styles.successTitle}>Expense logged</Text>
          <Text style={styles.successSubtitle}>
            {formatMoney(parseFloat(amount) || 0, profile?.currency ?? 'USD')} • {merchant || 'Quick expense'}
          </Text>
        </View>
      ) : (
        <View style={styles.formContainer}>
          {/* Amount input */}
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
          </View>

          {/* Merchant */}
          <TextInput
            placeholder="What did you buy? (optional)"
            placeholderTextColor="#8E8E93"
            value={merchant}
            onChangeText={setMerchant}
            style={styles.input}
          />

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

          {/* Payment method */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Payment</Text>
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
          </View>

          <Button
            onPress={handleSubmit}
            fullWidth
            size="lg"
            loading={submitting}
            disabled={submitting || !parseFloat(amount)}
          >
            Log expense
          </Button>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    gap: 16,
    minHeight: 300,
  },
  loadingIndicator: {
    marginVertical: 12,
    alignSelf: 'flex-start',
  },
  emptyHint: {
    fontSize: 13,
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
    fontSize: 18,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  successSubtitle: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 4,
  },
  amountSection: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySymbol: {
    fontSize: 28,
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
    marginTop: 12,
  },
  quickAmountBtn: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3C3C43',
    marginBottom: 8,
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
    paddingVertical: 10,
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
    fontSize: 10,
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
    paddingVertical: 10,
  },
  pmGridItemSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#EAF3FF',
  },
  pmText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8E93',
  },
  pmTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
});
