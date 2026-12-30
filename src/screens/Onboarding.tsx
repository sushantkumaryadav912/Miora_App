import { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronLeft, Wallet, PiggyBank, Shield, Sparkles } from 'lucide-react-native';
import { updateDoc, addDoc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { userDoc, userCollection } from '@/lib/firebase';
import { CURRENCIES } from '@/lib/currencies';
import { DEFAULT_CATEGORIES, getCategoryIcon } from '@/lib/categories';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

type OnboardingProps = {
  onComplete: () => void;
};

const STEPS = [
  { key: 'name', label: 'Your Name', icon: Sparkles },
  { key: 'money', label: 'Monthly Money', icon: Wallet },
  { key: 'savings', label: 'Savings', icon: PiggyBank },
  { key: 'emergency', label: 'Emergency Fund', icon: Shield },
  { key: 'categories', label: 'Categories', icon: Wallet },
  { key: 'finish', label: 'Review', icon: Check },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const { user, profile, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [currency, setCurrency] = useState(profile?.currency ?? 'USD');
  const [cashBalance, setCashBalance] = useState('');
  const [bankUpiBalance, setBankUpiBalance] = useState('');
  const [wallets, setWallets] = useState<{ id: string; name: string; balance: string; currency: string }[]>([]);
  const [creditCardLimit, setCreditCardLimit] = useState('');
  const [creditCardCapPercent, setCreditCardCapPercent] = useState('30');
  const [creditCardUsed, setCreditCardUsed] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [salaryDay, setSalaryDay] = useState('1');
  const [savingsAmount, setSavingsAmount] = useState('');
  const [emergencyTarget, setEmergencyTarget] = useState('');
  const [emergencyMonthly, setEmergencyMonthly] = useState('');

  const [selectedCategories, setSelectedCategories] = useState(
    DEFAULT_CATEGORIES.map((c) => ({ ...c, budget: '' }))
  );

  const isLastStep = step === STEPS.length - 1;
  const progress = ((step + 1) / STEPS.length) * 100;

  async function handleNext() {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    await finishOnboarding();
  }

  async function finishOnboarding() {
    if (!user) return;
    setSubmitting(true);

    const now = new Date().toISOString();
    const uid = user.uid;

    const parsedCash = parseFloat(cashBalance) || 0;
    const parsedBankUpi = parseFloat(bankUpiBalance) || 0;
    const parsedWallets = wallets
      .filter((w) => w.name.trim())
      .map((w) => ({
        id: w.id,
        name: w.name.trim(),
        balance: parseFloat(w.balance) || 0,
        currency: w.currency || currency,
      }));
    const totalWallets = parsedWallets
      .filter((w) => w.currency === currency)
      .reduce((s, w) => s + w.balance, 0);
    const totalLiquid = parsedCash + parsedBankUpi + totalWallets;
    const parsedCardLimit = Math.max(0, parseFloat(creditCardLimit) || 0);
    const parsedCardCap = Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30));
    const parsedCardUsed = Math.max(0, parseFloat(creditCardUsed) || 0);

    // Update the profile document at users/{uid}
    await updateDoc(userDoc(uid), {
      display_name: displayName.trim() || 'New User',
      currency,
      current_balance: totalLiquid,
      cash_balance: parsedCash,
      bank_upi_balance: parsedBankUpi,
      wallet_balances: parsedWallets,
      credit_card_limit: parsedCardLimit,
      credit_card_cap_percent: parsedCardCap,
      credit_card_used: parsedCardUsed,
      monthly_amount: parseFloat(monthlyAmount) || 0,
      salary_day: Math.min(31, Math.max(1, parseInt(salaryDay) || 1)),
      savings_amount: parseFloat(savingsAmount) || 0,
      emergency_target: parseFloat(emergencyTarget) || 0,
      emergency_monthly: parseFloat(emergencyMonthly) || 0,
      onboarding_completed: true,
      updated_at: now,
    });

    // Batch-write categories to users/{uid}/categories
    const catsRef = userCollection(uid, 'categories');
    const writes = selectedCategories.map((c, i) =>
      addDoc(catsRef, {
        name: c.name,
        icon: c.icon,
        color: c.color,
        budget_limit: parseFloat(c.budget) || 0,
        sort_order: i,
        created_at: now,
        updated_at: now,
      })
    );
    await Promise.all(writes);

    await refreshProfile();
    setSubmitting(false);
    onComplete();
  }

  const StepIcon = STEPS[step].icon;
  const currencySymbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress header */}
      <View style={styles.header}>
        {step > 0 ? (
          <Pressable onPress={() => setStep(step - 1)} style={styles.backBtn}>
            <ChevronLeft size={22} color="#6E6E73" />
          </Pressable>
        ) : <View style={styles.backSpacer} />}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` as `${number}%` }]} />
        </View>
        <Text style={styles.stepNum}>{step + 1}/{STEPS.length}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.stepHeader}>
          <View style={styles.stepIconBox}>
            <StepIcon size={24} color="#007AFF" />
          </View>
          <View>
            <Text style={styles.stepTitle}>{STEPS[step].label}</Text>
            <Text style={styles.stepSubtitle}>
              {step === 0 && "Let's personalize your experience"}
              {step === 1 && 'How much money comes in each month?'}
              {step === 2 && 'How much do you want to save each month?'}
              {step === 3 && 'Build your safety net'}
              {step === 4 && 'Pick your spending categories'}
              {step === 5 && "Here's your financial model"}
            </Text>
          </View>
        </View>

        <View style={styles.formGroup}>
          {step === 0 ? (
            <>
              <Input
                label="What should we call you?"
                placeholder="Your name"
                value={displayName}
                onChangeText={setDisplayName}
              />
              <Text style={styles.fieldLabel}>Currency</Text>
              <View style={styles.currencyGrid}>
                {CURRENCIES.map((c) => {
                  const selected = currency === c.code;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => setCurrency(c.code)}
                      style={[styles.currencyCard, selected && styles.currencySelected]}
                    >
                      <Text style={[styles.currencySymbol, selected && styles.selectedText]}>{c.symbol}</Text>
                      <Text style={[styles.currencyCode, selected && styles.selectedText]}>{c.code}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <Text style={styles.fieldLabel}>Current Balances by Account</Text>
              <Input
                label={`Cash in hand (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 25000"
                value={cashBalance}
                onChangeText={setCashBalance}
                hint="Physical cash you hold right now"
              />
              <Input
                label={`Bank & UPI balance (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 10000"
                value={bankUpiBalance}
                onChangeText={setBankUpiBalance}
                hint="Combined bucket — UPI payments deduct from your bank balance"
              />

              {/* App Wallets (Paytm, Amazon Pay, Custom & Multi-Currency) */}
              <Text style={styles.fieldLabel}>App Wallets & Foreign Accounts (optional)</Text>
              <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                {['Paytm Wallet', 'Amazon Pay', 'PhonePe Wallet'].map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      if (wallets.some((w) => w.name.toLowerCase() === preset.toLowerCase())) return;
                      setWallets((prev) => [...prev, { id: `${Date.now()}-${preset}`, name: preset, balance: '', currency }]);
                    }}
                    style={styles.salaryDayPill}
                  >
                    <Text style={styles.salaryDayPillText}>+ {preset}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() =>
                    setWallets((prev) => [
                      ...prev,
                      { id: `${Date.now()}-custom`, name: '', balance: '', currency },
                    ])
                  }
                  style={[styles.salaryDayPill, styles.salaryDayPillActive]}
                >
                  <Text style={[styles.salaryDayPillText, styles.salaryDayPillTextActive]}>
                    + Custom Wallet
                  </Text>
                </Pressable>
              </View>
              {wallets.map((w) => {
                const cycleCurrency = () => {
                  const idx = CURRENCIES.findIndex((c) => c.code === w.currency);
                  const next = CURRENCIES[(idx + 1) % CURRENCIES.length].code;
                  setWallets((prev) => prev.map((item) => (item.id === w.id ? { ...item, currency: next } : item)));
                };
                return (
                  <View key={w.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <View style={{ flex: 1.4 }}>
                      <Input
                        placeholder="Wallet / bank name"
                        value={w.name}
                        onChangeText={(txt) =>
                          setWallets((prev) => prev.map((item) => (item.id === w.id ? { ...item, name: txt } : item)))
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        placeholder="0"
                        keyboardType="numeric"
                        value={w.balance}
                        onChangeText={(txt) =>
                          setWallets((prev) => prev.map((item) => (item.id === w.id ? { ...item, balance: txt } : item)))
                        }
                      />
                    </View>
                    <Pressable
                      onPress={cycleCurrency}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 10,
                        borderRadius: 10,
                        backgroundColor: w.currency !== currency ? '#FFF3E0' : '#F2F2F7',
                        borderWidth: 1,
                        borderColor: w.currency !== currency ? '#FF9500' : '#E5E5EA',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: w.currency !== currency ? '#C77000' : '#1C1C1E' }}>
                        {w.currency}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setWallets((prev) => prev.filter((item) => item.id !== w.id))}
                      style={{ padding: 4 }}
                    >
                      <Text style={{ color: '#FF3B30', fontWeight: '700', fontSize: 15 }}>×</Text>
                    </Pressable>
                  </View>
                );
              })}

              {/* Credit Card (optional) */}
              <Text style={styles.fieldLabel}>Credit Card (optional)</Text>
              <Input
                label={`Credit card total limit (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 2000"
                value={creditCardLimit}
                onChangeText={setCreditCardLimit}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Input
                    label="Safe usage cap (%)"
                    keyboardType="numeric"
                    placeholder="30"
                    value={creditCardCapPercent}
                    onChangeText={setCreditCardCapPercent}
                    hint={
                      (parseFloat(creditCardLimit) || 0) > 0
                        ? `Safe limit: ${currencySymbol}${Math.round(((parseFloat(creditCardLimit) || 0) * Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30))) / 100)}`
                        : 'Recommended: 30%'
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`Already used (${currencySymbol})`}
                    keyboardType="numeric"
                    placeholder="0"
                    value={creditCardUsed}
                    onChangeText={setCreditCardUsed}
                  />
                </View>
              </View>

              <Input
                label={`Monthly salary / income (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 50000"
                value={monthlyAmount}
                onChangeText={setMonthlyAmount}
                hint="Your expected monthly salary or recurring income"
              />
              <Text style={styles.fieldLabel}>Salary arrival day of the month</Text>
              <View style={styles.salaryDayRow}>
                {['1', '5', '10', '25', '30'].map((day) => {
                  const isSel = salaryDay === day;
                  return (
                    <Pressable
                      key={day}
                      onPress={() => setSalaryDay(day)}
                      style={[styles.salaryDayPill, isSel && styles.salaryDayPillActive]}
                    >
                      <Text style={[styles.salaryDayPillText, isSel && styles.salaryDayPillTextActive]}>
                        {day === '1' ? '1st' : `${day}th`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Input
                label="Or specific day (1-31)"
                keyboardType="numeric"
                placeholder="e.g. 7"
                value={salaryDay}
                onChangeText={(val) => {
                  const num = parseInt(val);
                  if (!val || (num >= 1 && num <= 31)) setSalaryDay(val);
                }}
                hint="Miora tracks pre-salary periods until this day each month"
              />
            </>
          ) : null}

          {step === 2 ? (
            <Input
              label={`Monthly savings (${currencySymbol})`}
              keyboardType="numeric"
              placeholder="e.g. 5000"
              value={savingsAmount}
              onChangeText={setSavingsAmount}
              hint="This amount is protected — Miora won't let you spend it"
            />
          ) : null}

          {step === 3 ? (
            <>
              <Input
                label={`Emergency fund target (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 150000"
                value={emergencyTarget}
                onChangeText={setEmergencyTarget}
                hint="Aim for 3-6 months of expenses"
              />
              <Input
                label={`Monthly contribution (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 3000"
                value={emergencyMonthly}
                onChangeText={setEmergencyMonthly}
                hint="Amount set aside each month"
              />
            </>
          ) : null}

          {step === 4 ? (
            <View style={styles.catsContainer}>
              <Text style={styles.catsDesc}>
                Set a monthly budget for each category (optional).
              </Text>
              {selectedCategories.map((cat, i) => {
                const Icon = getCategoryIcon(cat.icon);
                return (
                  <Card key={i} padding="sm">
                    <View style={styles.catRow}>
                      <View style={[styles.catIconCircle, { backgroundColor: cat.color + '25' }]}>
                        <Icon size={18} color={cat.color} />
                      </View>
                      <Text style={styles.catName}>{cat.name}</Text>
                      <Input
                        placeholder="Budget"
                        keyboardType="numeric"
                        value={cat.budget}
                        onChangeText={(txt) => {
                          const next = [...selectedCategories];
                          next[i] = { ...next[i], budget: txt };
                          setSelectedCategories(next);
                        }}
                        containerStyle={styles.catInputContainer}
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}

          {step === 5 ? (
            <View style={styles.reviewContainer}>
              <Card padding="lg" style={styles.reviewCard}>
                <Text style={styles.reviewTitle}>Your Financial Model</Text>
                <View style={styles.reviewRows}>
                  <ReviewRow label="Cash in hand" value={`${currencySymbol}${parseFloat(cashBalance) || 0}`} />
                  <ReviewRow label="Bank & UPI" value={`${currencySymbol}${parseFloat(bankUpiBalance) || 0}`} />
                  {wallets.filter((w) => w.name.trim()).map((w) => (
                    <ReviewRow
                      key={w.id}
                      label={`${w.name.trim()} (${w.currency})`}
                      value={`${CURRENCIES.find((c) => c.code === w.currency)?.symbol ?? w.currency}${parseFloat(w.balance) || 0}`}
                    />
                  ))}
                  <ReviewRow
                    label={`Total liquid (${currency})`}
                    value={`${currencySymbol}${(parseFloat(cashBalance) || 0) + (parseFloat(bankUpiBalance) || 0) + wallets.filter((w) => w.currency === currency).reduce((s, w) => s + (parseFloat(w.balance) || 0), 0)}`}
                    highlight
                  />
                  {(parseFloat(creditCardLimit) || 0) > 0 ? (
                    <ReviewRow
                      label={`Credit card (${Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30))}% cap)`}
                      value={`${currencySymbol}${Math.round(((parseFloat(creditCardLimit) || 0) * Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30))) / 100)} / ${currencySymbol}${parseFloat(creditCardLimit) || 0}`}
                    />
                  ) : null}
                  <ReviewRow label="Monthly salary" value={`${currencySymbol}${parseFloat(monthlyAmount) || 0}`} />
                  <ReviewRow label="Salary arrival day" value={`${salaryDay === '1' ? '1st' : `${salaryDay}th`} of month`} />
                  <ReviewRow label="Savings (protected)" value={`${currencySymbol}${parseFloat(savingsAmount) || 0}`} />
                  <ReviewRow label="Emergency fund target" value={`${currencySymbol}${parseFloat(emergencyTarget) || 0}`} />
                  <ReviewRow label="Emergency monthly" value={`${currencySymbol}${parseFloat(emergencyMonthly) || 0}`} />
                  <View style={styles.reviewDivider} />
                  <ReviewRow
                    label="Safe to spend"
                    value={`${currencySymbol}${Math.max(0, (parseFloat(monthlyAmount) || 0) - (parseFloat(savingsAmount) || 0) - (parseFloat(emergencyMonthly) || 0))}`}
                    highlight
                  />
                </View>
              </Card>
              <Text style={styles.reviewFooter}>
                Miora will track your spending against this model. You can adjust anytime.
              </Text>
            </View>
          ) : null}

          <Button onPress={handleNext} fullWidth size="lg" loading={submitting} disabled={submitting} style={styles.nextBtn}>
            {isLastStep ? 'Start using Miora' : 'Continue'}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ReviewRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={[styles.reviewLabel, highlight && styles.highlightText]}>{label}</Text>
      <Text style={[styles.reviewValue, highlight && styles.highlightText]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  backSpacer: {
    width: 30,
  },
  track: {
    flex: 1,
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '600',
    color: '#AEAEB2',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  stepIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#EAF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
  },
  stepSubtitle: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 2,
  },
  formGroup: {
    gap: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
  },
  currencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  salaryDayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  salaryDayPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  salaryDayPillActive: {
    borderColor: '#007AFF',
    backgroundColor: '#EAF3FF',
  },
  salaryDayPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
  },
  salaryDayPillTextActive: {
    color: '#007AFF',
    fontWeight: '700',
  },
  currencyCard: {
    width: '31%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  currencySelected: {
    borderColor: '#007AFF',
    backgroundColor: '#EAF3FF',
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  currencyCode: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 2,
  },
  selectedText: {
    color: '#007AFF',
  },
  catsContainer: {
    gap: 8,
  },
  catsDesc: {
    fontSize: 12,
    color: '#6E6E73',
    marginBottom: 4,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  catInputContainer: {
    width: 100,
    marginBottom: 0,
  },
  reviewContainer: {
    gap: 12,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
  },
  reviewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  reviewRows: {
    gap: 8,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reviewLabel: {
    fontSize: 12,
    color: '#6E6E73',
  },
  reviewValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  highlightText: {
    color: '#007AFF',
    fontWeight: '800',
  },
  reviewDivider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 4,
  },
  reviewFooter: {
    fontSize: 12,
    color: '#AEAEB2',
    textAlign: 'center',
  },
  nextBtn: {
    marginTop: 12,
  },
});
