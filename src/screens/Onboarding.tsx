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
  const [currentBalance, setCurrentBalance] = useState('');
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

    // Update the profile document at users/{uid}
    await updateDoc(userDoc(uid), {
      display_name: displayName.trim() || 'New User',
      currency,
      current_balance: parseFloat(currentBalance) || 0,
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
              <Input
                label={`Current balance with you (${currencySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 25000"
                value={currentBalance}
                onChangeText={setCurrentBalance}
                hint="Actual liquid cash in your bank accounts & wallet right now"
              />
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
                  <ReviewRow label="Current balance (in hand/bank)" value={`${currencySymbol}${parseFloat(currentBalance) || 0}`} />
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
    fontSize: 13,
    color: '#6E6E73',
    marginTop: 2,
  },
  formGroup: {
    gap: 16,
  },
  fieldLabel: {
    fontSize: 13,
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
    fontSize: 13,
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  currencyCode: {
    fontSize: 11,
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
    fontSize: 13,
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
    fontSize: 14,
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
    fontSize: 16,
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
    fontSize: 13,
    color: '#6E6E73',
  },
  reviewValue: {
    fontSize: 14,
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
