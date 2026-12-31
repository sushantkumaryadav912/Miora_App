import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet } from 'react-native';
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
import { Modal } from '@/components/ui/Modal';
import type { CurrencyAccountConfig } from '@/types';

type OnboardingProps = {
  onComplete: () => void;
};

type SecondaryDraft = {
  cashBalance: string;
  bankUpiBalance: string;
  wallets: { id: string; name: string; balance: string }[];
  creditCardLimit: string;
  creditCardCapPercent: string;
  creditCardUsed: string;
  monthlyAmount: string;
  salaryDay: string;
};

const EMPTY_SECONDARY_DRAFT: SecondaryDraft = {
  cashBalance: '',
  bankUpiBalance: '',
  wallets: [],
  creditCardLimit: '',
  creditCardCapPercent: '30',
  creditCardUsed: '',
  monthlyAmount: '',
  salaryDay: '1',
};

export function Onboarding({ onComplete }: OnboardingProps) {
  const { user, profile, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [currency, setCurrency] = useState(profile?.currency ?? 'INR');
  const [secondaryCurrencies, setSecondaryCurrencies] = useState<string[]>(
    profile?.secondary_currencies ?? []
  );
  const [secondaryEnabled, setSecondaryEnabled] = useState<boolean>(
    (profile?.secondary_currencies?.length ?? 0) > 0
  );
  const [secondaryCount, setSecondaryCount] = useState<number>(
    Math.max(1, profile?.secondary_currencies?.length ?? 1)
  );
  const [showSecondaryCountModal, setShowSecondaryCountModal] = useState(false);
  const [pendingSecondaryCount, setPendingSecondaryCount] = useState<number>(1);
  const [secondaryDrafts, setSecondaryDrafts] = useState<Record<string, SecondaryDraft>>({});

  const [cashBalance, setCashBalance] = useState('');
  const [bankUpiBalance, setBankUpiBalance] = useState('');
  const [bankAccounts, setBankAccounts] = useState<{ id: string; name: string; balance: string }[]>([
    { id: 'bank-1', name: 'Bank Account 1', balance: '' },
  ]);
  const [hasCash, setHasCash] = useState(true);
  const [hasBank, setHasBank] = useState(true);
  const [bankCount, setBankCount] = useState(1);
  const [hasWallet, setHasWallet] = useState(false);
  const [hasCreditCard, setHasCreditCard] = useState(false);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [sourcesConfirmed, setSourcesConfirmed] = useState(false);
  const [wallets, setWallets] = useState<{ id: string; name: string; balance: string; currency: string }[]>([]);
  const [creditCardLimit, setCreditCardLimit] = useState('');
  const [creditCardCapPercent, setCreditCardCapPercent] = useState('30');
  const [creditCardUsed, setCreditCardUsed] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [salaryDay, setSalaryDay] = useState('1');
  const [savingsAmount, setSavingsAmount] = useState('');
  const [emergencyTarget, setEmergencyTarget] = useState('');
  const [emergencyMonthly, setEmergencyMonthly] = useState('');
  const [emergencyMode, setEmergencyMode] = useState<'primary' | 'secondary' | 'multiple'>('primary');
  const [emergencyCurrencies, setEmergencyCurrencies] = useState<string[]>([]);
  const [emergencyDrafts, setEmergencyDrafts] = useState<Record<string, { target: string; monthly: string }>>({});

  const [selectedCategories, setSelectedCategories] = useState(
    DEFAULT_CATEGORIES.map((c) => ({ ...c, budget: '' }))
  );

  // Dynamic step list: primary money screen + one identical screen per secondary currency
  const steps = useMemo(
    () => [
      { key: 'name', label: 'Your Name & Currencies', icon: Sparkles, currencyCode: currency },
      { key: 'money', label: `Primary Money (${currency})`, icon: Wallet, currencyCode: currency },
      ...secondaryCurrencies.map((code) => ({
        key: `secondary:${code}`,
        label: `Secondary Money (${code})`,
        icon: Wallet,
        currencyCode: code,
      })),
      { key: 'savings', label: 'Savings', icon: PiggyBank, currencyCode: currency },
      { key: 'emergency', label: 'Emergency Fund', icon: Shield, currencyCode: currency },
      { key: 'categories', label: 'Categories', icon: Wallet, currencyCode: currency },
      { key: 'finish', label: 'Review', icon: Check, currencyCode: currency },
    ],
    [currency, secondaryCurrencies]
  );

  const safeStep = Math.min(step, steps.length - 1);
  const currentStep = steps[safeStep];
  const isLastStep = safeStep === steps.length - 1;
  const progress = ((safeStep + 1) / steps.length) * 100;

  function updateSecondaryDraft(code: string, patch: Partial<SecondaryDraft>) {
    setSecondaryDrafts((prev) => ({
      ...prev,
      [code]: { ...(prev[code] ?? EMPTY_SECONDARY_DRAFT), ...patch },
    }));
  }

  function toggleSecondaryCurrency(code: string) {
    if (code === currency) return;
    setSecondaryCurrencies((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= secondaryCount) return prev;
      return [...prev, code];
    });
  }

  async function handleNext() {
    if (currentStep.key === 'name' && !sourcesConfirmed) {
      setShowSourcesModal(true);
      return;
    }
    if (safeStep < steps.length - 1) {
      setStep(safeStep + 1);
      return;
    }
    await finishOnboarding();
  }

  function confirmPaymentSources() {
    if (hasBank) {
      setBankAccounts((prev) => {
        const next = [...prev];
        while (next.length < bankCount) {
          next.push({ id: `bank-${next.length + 1}`, name: `Bank Account ${next.length + 1}`, balance: '' });
        }
        return next.slice(0, bankCount);
      });
    }
    setSourcesConfirmed(true);
    setShowSourcesModal(false);
    if (currentStep.key === 'name') {
      setStep(safeStep + 1);
    }
  }

  async function finishOnboarding() {
    if (!user) return;
    setSubmitting(true);

    const now = new Date().toISOString();
    const uid = user.uid;

    const parsedCash = hasCash ? (parseFloat(cashBalance) || 0) : 0;
    const parsedBankAccounts =
      hasBank && bankCount > 1
        ? bankAccounts.map((b, idx) => ({
            id: b.id,
            name: b.name.trim() || `Bank Account ${idx + 1}`,
            balance: parseFloat(b.balance) || 0,
          }))
        : [];
    const parsedBankUpi = !hasBank
      ? 0
      : bankCount > 1
      ? parsedBankAccounts.reduce((s, b) => s + b.balance, 0)
      : parseFloat(bankUpiBalance) || 0;
    const parsedWallets = (hasWallet ? wallets : [])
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
    const parsedCardLimit = hasCreditCard ? Math.max(0, parseFloat(creditCardLimit) || 0) : 0;
    const parsedCardCap = Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30));
    const parsedCardUsed = hasCreditCard ? Math.max(0, parseFloat(creditCardUsed) || 0) : 0;

    const secondaryAccounts: Record<string, CurrencyAccountConfig> = {};
    secondaryCurrencies.forEach((code) => {
      const d = secondaryDrafts[code] ?? EMPTY_SECONDARY_DRAFT;
      secondaryAccounts[code] = {
        currency: code,
        cash_balance: parseFloat(d.cashBalance) || 0,
        bank_upi_balance: parseFloat(d.bankUpiBalance) || 0,
        wallet_balances: d.wallets
          .filter((w) => w.name.trim())
          .map((w) => ({
            id: w.id,
            name: w.name.trim(),
            balance: parseFloat(w.balance) || 0,
            currency: code,
          })),
        credit_card_limit: Math.max(0, parseFloat(d.creditCardLimit) || 0),
        credit_card_cap_percent: Math.min(100, Math.max(1, parseFloat(d.creditCardCapPercent) || 30)),
        credit_card_used: Math.max(0, parseFloat(d.creditCardUsed) || 0),
        monthly_amount: parseFloat(d.monthlyAmount) || 0,
        salary_day: Math.min(31, Math.max(1, parseInt(d.salaryDay) || 1)),
      };
    });

    // Build per-currency emergency fund targets (primary fields stay strictly in primary currency)
    let activeEmergencyCurrencies: string[] = [currency];
    if (secondaryEnabled && secondaryCurrencies.length > 0 && emergencyMode !== 'primary') {
      const picked = emergencyCurrencies.filter(
        (code) => code === currency || secondaryCurrencies.includes(code)
      );
      if (picked.length > 0) {
        activeEmergencyCurrencies = picked;
      }
    }
    const emergencyTargetsMap: Record<string, { target: number; monthly: number }> = {};
    activeEmergencyCurrencies.forEach((code) => {
      if (code === currency && emergencyMode === 'primary') {
        emergencyTargetsMap[code] = {
          target: parseFloat(emergencyTarget) || 0,
          monthly: parseFloat(emergencyMonthly) || 0,
        };
      } else {
        const d = emergencyDrafts[code];
        emergencyTargetsMap[code] = {
          target: parseFloat(d?.target ?? (code === currency ? emergencyTarget : '')) || 0,
          monthly: parseFloat(d?.monthly ?? (code === currency ? emergencyMonthly : '')) || 0,
        };
      }
    });
    const primaryEmergencyEntry = emergencyTargetsMap[currency] ?? { target: 0, monthly: 0 };

    // Update the profile document at users/{uid}
    await updateDoc(userDoc(uid), {
      display_name: displayName.trim() || 'New User',
      currency,
      secondary_currencies: secondaryCurrencies,
      secondary_accounts: secondaryAccounts,
      current_balance: totalLiquid,
      cash_balance: parsedCash,
      bank_upi_balance: parsedBankUpi,
      bank_accounts: parsedBankAccounts,
      wallet_balances: parsedWallets,
      streak_count: 0,
      credit_card_limit: parsedCardLimit,
      credit_card_cap_percent: parsedCardCap,
      credit_card_used: parsedCardUsed,
      monthly_amount: parseFloat(monthlyAmount) || 0,
      salary_day: Math.min(31, Math.max(1, parseInt(salaryDay) || 1)),
      savings_amount: parseFloat(savingsAmount) || 0,
      emergency_target: primaryEmergencyEntry.target,
      emergency_monthly: primaryEmergencyEntry.monthly,
      emergency_currencies: activeEmergencyCurrencies,
      emergency_targets: emergencyTargetsMap,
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

  const StepIcon = currentStep.icon;
  const currencySymbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';
  const activeSecondaryCode = currentStep.key.startsWith('secondary:')
    ? currentStep.currencyCode
    : null;
  const activeSecondaryDraft = activeSecondaryCode
    ? (secondaryDrafts[activeSecondaryCode] ?? EMPTY_SECONDARY_DRAFT)
    : EMPTY_SECONDARY_DRAFT;
  const activeSecondarySymbol = activeSecondaryCode
    ? (CURRENCIES.find((c) => c.code === activeSecondaryCode)?.symbol ?? activeSecondaryCode)
    : currencySymbol;

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress header */}
      <View style={styles.header}>
        {safeStep > 0 ? (
          <Pressable onPress={() => setStep(safeStep - 1)} style={styles.backBtn}>
            <ChevronLeft size={22} color="#6E6E73" />
          </Pressable>
        ) : <View style={styles.backSpacer} />}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` as `${number}%` }]} />
        </View>
        <Text style={styles.stepNum}>{safeStep + 1}/{steps.length}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.stepHeader}>
          <View style={styles.stepIconBox}>
            <StepIcon size={24} color="#007AFF" />
          </View>
          <View>
            <Text style={styles.stepTitle}>{currentStep.label}</Text>
            <Text style={styles.stepSubtitle}>
              {currentStep.key === 'name' && 'Pick your primary currency and any secondary ones'}
              {currentStep.key === 'money' && `Set up your ${currency} accounts & monthly income`}
              {currentStep.key.startsWith('secondary:') && `Set up your ${activeSecondaryCode} accounts separately`}
              {currentStep.key === 'savings' && 'How much do you want to save each month?'}
              {currentStep.key === 'emergency' && 'Build your safety net'}
              {currentStep.key === 'categories' && 'Pick your spending categories'}
              {currentStep.key === 'finish' && "Here's your financial model"}
            </Text>
          </View>
        </View>

        <View style={styles.formGroup}>
          {currentStep.key === 'name' ? (
            <>
              <Input
                label="What should we call you?"
                placeholder="Your name"
                value={displayName}
                onChangeText={setDisplayName}
              />
              <Text style={styles.fieldLabel}>Primary currency (shown across the app)</Text>
              <View style={styles.currencyGrid}>
                {CURRENCIES.map((c) => {
                  const selected = currency === c.code;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => {
                        setCurrency(c.code);
                        setSecondaryCurrencies((prev) => prev.filter((sc) => sc !== c.code));
                      }}
                      style={[styles.currencyCard, selected && styles.currencySelected]}
                    >
                      <Text style={[styles.currencySymbol, selected && styles.selectedText]}>{c.symbol}</Text>
                      <Text style={[styles.currencyCode, selected && styles.selectedText]}>{c.code}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.fieldLabel}>I also use secondary currencies</Text>
                  <Text style={{ fontSize: 12, color: '#6E6E73' }}>
                    Track extra currencies separately from {currency}
                  </Text>
                </View>
                <Switch
                  value={secondaryEnabled}
                  onValueChange={(val) => {
                    if (val) {
                      setPendingSecondaryCount(Math.max(1, secondaryCurrencies.length || 1));
                      setShowSecondaryCountModal(true);
                    } else {
                      setSecondaryEnabled(false);
                      setSecondaryCurrencies([]);
                      setSecondaryCount(1);
                    }
                  }}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>
              {secondaryEnabled ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#6E6E73' }}>
                      Select {secondaryCount} {secondaryCount === 1 ? 'currency' : 'currencies'} ({secondaryCurrencies.length}/{secondaryCount})
                    </Text>
                    <Pressable
                      onPress={() => {
                        setPendingSecondaryCount(secondaryCount);
                        setShowSecondaryCountModal(true);
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#007AFF' }}>
                        Change count
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.currencyGrid}>
                    {CURRENCIES.filter((c) => c.code !== currency).map((c) => {
                      const selected = secondaryCurrencies.includes(c.code);
                      const atLimit = !selected && secondaryCurrencies.length >= secondaryCount;
                      return (
                        <Pressable
                          key={c.code}
                          onPress={() => toggleSecondaryCurrency(c.code)}
                          style={[
                            styles.currencyCard,
                            selected && styles.currencySelected,
                            atLimit && { opacity: 0.45 },
                          ]}
                        >
                          <Text style={[styles.currencySymbol, selected && styles.selectedText]}>{c.symbol}</Text>
                          <Text style={[styles.currencyCode, selected && styles.selectedText]}>{c.code}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </>
          ) : null}

          {currentStep.key === 'money' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.fieldLabel}>Current Balances by Account</Text>
                <Pressable onPress={() => setShowSourcesModal(true)}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#007AFF' }}>
                    Edit sources
                  </Text>
                </Pressable>
              </View>

              {hasCash ? (
                <Input
                  label={`Cash in hand (${currencySymbol})`}
                  keyboardType="numeric"
                  placeholder="e.g. 25000"
                  value={cashBalance}
                  onChangeText={setCashBalance}
                  hint="Physical cash you hold right now"
                />
              ) : null}

              {hasBank ? (
                bankCount > 1 ? (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.fieldLabel}>Bank & UPI Accounts ({bankCount})</Text>
                    {bankAccounts.map((b, idx) => (
                      <View key={b.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <View style={{ flex: 1.4 }}>
                          <Input
                            placeholder={`Bank Account ${idx + 1}`}
                            value={b.name}
                            onChangeText={(txt) =>
                              setBankAccounts((prev) =>
                                prev.map((item) => (item.id === b.id ? { ...item, name: txt } : item))
                              )
                            }
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Input
                            placeholder={`${currencySymbol}0`}
                            keyboardType="numeric"
                            value={b.balance}
                            onChangeText={(txt) =>
                              setBankAccounts((prev) =>
                                prev.map((item) => (item.id === b.id ? { ...item, balance: txt } : item))
                              )
                            }
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Input
                    label={`Bank & UPI balance (${currencySymbol})`}
                    keyboardType="numeric"
                    placeholder="e.g. 10000"
                    value={bankUpiBalance}
                    onChangeText={setBankUpiBalance}
                    hint="Combined bucket — UPI payments deduct from your bank balance"
                  />
                )
              ) : null}

              {hasWallet ? (
                <>
                  {/* App Wallets (FamPay, Paytm, Amazon Pay, Custom & Multi-Currency) */}
                  <Text style={styles.fieldLabel}>App Wallets & Wallet-UPI (e.g. FamPay)</Text>
                  <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                    {['FamPay', 'Paytm Wallet', 'Amazon Pay', 'PhonePe Wallet'].map((preset) => (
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
                        paddingHorizontal: 8,
                        paddingVertical: 8,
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
                </>
              ) : null}

              {hasCreditCard ? (
                <>
                  {/* Credit Card (optional) */}
                  <Text style={styles.fieldLabel}>Credit Card</Text>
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
                </>
              ) : null}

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

          {activeSecondaryCode ? (
            <>
              <Text style={styles.fieldLabel}>{activeSecondaryCode} Balances by Account</Text>
              <Input
                label={`Cash in hand (${activeSecondarySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 5000"
                value={activeSecondaryDraft.cashBalance}
                onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { cashBalance: v })}
              />
              <Input
                label={`Bank & UPI balance (${activeSecondarySymbol})`}
                keyboardType="numeric"
                placeholder="e.g. 15000"
                value={activeSecondaryDraft.bankUpiBalance}
                onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { bankUpiBalance: v })}
              />
              <Text style={styles.fieldLabel}>{activeSecondaryCode} App Wallets (optional)</Text>
              <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                <Pressable
                  onPress={() =>
                    updateSecondaryDraft(activeSecondaryCode, {
                      wallets: [
                        ...activeSecondaryDraft.wallets,
                        { id: `${Date.now()}-${activeSecondaryCode}`, name: '', balance: '' },
                      ],
                    })
                  }
                  style={[styles.salaryDayPill, styles.salaryDayPillActive]}
                >
                  <Text style={[styles.salaryDayPillText, styles.salaryDayPillTextActive]}>
                    + Custom Wallet
                  </Text>
                </Pressable>
              </View>
              {activeSecondaryDraft.wallets.map((w) => (
                <View key={w.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <View style={{ flex: 1.4 }}>
                    <Input
                      placeholder="Wallet name"
                      value={w.name}
                      onChangeText={(txt) =>
                        updateSecondaryDraft(activeSecondaryCode, {
                          wallets: activeSecondaryDraft.wallets.map((item) =>
                            item.id === w.id ? { ...item, name: txt } : item
                          ),
                        })
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      placeholder="0"
                      keyboardType="numeric"
                      value={w.balance}
                      onChangeText={(txt) =>
                        updateSecondaryDraft(activeSecondaryCode, {
                          wallets: activeSecondaryDraft.wallets.map((item) =>
                            item.id === w.id ? { ...item, balance: txt } : item
                          ),
                        })
                      }
                    />
                  </View>
                  <Pressable
                    onPress={() =>
                      updateSecondaryDraft(activeSecondaryCode, {
                        wallets: activeSecondaryDraft.wallets.filter((item) => item.id !== w.id),
                      })
                    }
                    style={{ padding: 4 }}
                  >
                    <Text style={{ color: '#FF3B30', fontWeight: '700', fontSize: 15 }}>×</Text>
                  </Pressable>
                </View>
              ))}
              <Text style={styles.fieldLabel}>{activeSecondaryCode} Credit Card (optional)</Text>
              <Input
                label={`Credit card total limit (${activeSecondarySymbol})`}
                keyboardType="numeric"
                placeholder="0"
                value={activeSecondaryDraft.creditCardLimit}
                onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { creditCardLimit: v })}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Input
                    label="Safe usage cap (%)"
                    keyboardType="numeric"
                    placeholder="30"
                    value={activeSecondaryDraft.creditCardCapPercent}
                    onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { creditCardCapPercent: v })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`Already used (${activeSecondarySymbol})`}
                    keyboardType="numeric"
                    placeholder="0"
                    value={activeSecondaryDraft.creditCardUsed}
                    onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { creditCardUsed: v })}
                  />
                </View>
              </View>
              <Input
                label={`Monthly income in ${activeSecondaryCode} (${activeSecondarySymbol})`}
                keyboardType="numeric"
                placeholder="0"
                value={activeSecondaryDraft.monthlyAmount}
                onChangeText={(v) => updateSecondaryDraft(activeSecondaryCode, { monthlyAmount: v })}
              />
            </>
          ) : null}

          {currentStep.key === 'savings' ? (
            <Input
              label={`Monthly savings (${currencySymbol})`}
              keyboardType="numeric"
              placeholder="e.g. 5000"
              value={savingsAmount}
              onChangeText={setSavingsAmount}
              hint="This amount is protected — Miora won't let you spend it"
            />
          ) : null}

          {currentStep.key === 'emergency' ? (
            <>
              {secondaryCurrencies.length > 0 ? (
                <>
                  <Text style={styles.fieldLabel}>Which currency should your emergency fund be in?</Text>
                  <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                    {([
                      { key: 'primary', label: `Primary (${currency})` },
                      { key: 'secondary', label: 'Secondary' },
                      { key: 'multiple', label: 'Multiple' },
                    ] as const).map((opt) => {
                      const active = emergencyMode === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() => {
                            setEmergencyMode(opt.key);
                            if (opt.key === 'primary') {
                              setEmergencyCurrencies([currency]);
                            } else if (opt.key === 'secondary') {
                              setEmergencyCurrencies([secondaryCurrencies[0]]);
                            } else {
                              setEmergencyCurrencies([currency, secondaryCurrencies[0]]);
                            }
                          }}
                          style={[styles.salaryDayPill, active && styles.salaryDayPillActive]}
                        >
                          <Text style={[styles.salaryDayPillText, active && styles.salaryDayPillTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {emergencyMode === 'secondary' ? (
                    <>
                      <Text style={styles.fieldLabel}>Choose the secondary currency</Text>
                      <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                        {secondaryCurrencies.map((code) => {
                          const active = emergencyCurrencies.includes(code);
                          const sym = CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
                          return (
                            <Pressable
                              key={code}
                              onPress={() => setEmergencyCurrencies([code])}
                              style={[styles.salaryDayPill, active && styles.salaryDayPillActive]}
                            >
                              <Text style={[styles.salaryDayPillText, active && styles.salaryDayPillTextActive]}>
                                {sym} {code}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}

                  {emergencyMode === 'multiple' ? (
                    <>
                      <Text style={styles.fieldLabel}>Select all currencies for your emergency fund</Text>
                      <View style={[styles.salaryDayRow, { flexWrap: 'wrap' }]}>
                        {[currency, ...secondaryCurrencies].map((code) => {
                          const active = emergencyCurrencies.includes(code);
                          const sym = CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
                          return (
                            <Pressable
                              key={code}
                              onPress={() =>
                                setEmergencyCurrencies((prev) => {
                                  if (prev.includes(code)) {
                                    return prev.length > 1 ? prev.filter((x) => x !== code) : prev;
                                  }
                                  return [...prev, code];
                                })
                              }
                              style={[styles.salaryDayPill, active && styles.salaryDayPillActive]}
                            >
                              <Text style={[styles.salaryDayPillText, active && styles.salaryDayPillTextActive]}>
                                {sym} {code}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}
                </>
              ) : null}

              {emergencyMode === 'primary' || secondaryCurrencies.length === 0 ? (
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
              ) : (
                emergencyCurrencies.map((code) => {
                  const sym = CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
                  const draft = emergencyDrafts[code] ?? { target: '', monthly: '' };
                  return (
                    <View key={code} style={{ gap: 8 }}>
                      <Text style={styles.fieldLabel}>{code} Emergency Fund</Text>
                      <Input
                        label={`Emergency fund target (${sym})`}
                        keyboardType="numeric"
                        placeholder="0"
                        value={draft.target}
                        onChangeText={(v) =>
                          setEmergencyDrafts((prev) => ({
                            ...prev,
                            [code]: { ...(prev[code] ?? draft), target: v },
                          }))
                        }
                      />
                      <Input
                        label={`Monthly contribution (${sym})`}
                        keyboardType="numeric"
                        placeholder="0"
                        value={draft.monthly}
                        onChangeText={(v) =>
                          setEmergencyDrafts((prev) => ({
                            ...prev,
                            [code]: { ...(prev[code] ?? draft), monthly: v },
                          }))
                        }
                      />
                    </View>
                  );
                })
              )}
            </>
          ) : null}

          {currentStep.key === 'categories' ? (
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

          {currentStep.key === 'finish' ? (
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

      {showSourcesModal ? (
        <Modal
          open
          onClose={() => setShowSourcesModal(false)}
          title="Your Payment Sources"
        >
          <View style={{ gap: 16 }}>
            <Text style={{ fontSize: 15, color: '#3A3A3C' }}>
              Tell us which payment sources you use — we&apos;ll only ask for those fields.
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1C1C1E' }}>Cash in hand</Text>
                <Text style={{ fontSize: 12, color: '#6E6E73' }}>Physical cash balance</Text>
              </View>
              <Switch
                value={hasCash}
                onValueChange={setHasCash}
                trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#1C1C1E' }}>Bank account / UPI</Text>
                  <Text style={{ fontSize: 12, color: '#6E6E73' }}>Turn off if you only use wallet apps like FamPay</Text>
                </View>
                <Switch
                  value={hasBank}
                  onValueChange={setHasBank}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {hasBank ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F2F2F7', borderRadius: 12, padding: 12 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#1C1C1E' }}>
                    How many bank accounts?
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Pressable
                      onPress={() => setBankCount((n) => Math.max(1, n - 1))}
                      style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#1C1C1E' }}>−</Text>
                    </Pressable>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#007AFF', minWidth: 20, textAlign: 'center' }}>
                      {bankCount}
                    </Text>
                    <Pressable
                      onPress={() => setBankCount((n) => Math.min(10, n + 1))}
                      style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#1C1C1E' }}>+</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1C1C1E' }}>App wallet / Wallet-UPI</Text>
                <Text style={{ fontSize: 12, color: '#6E6E73' }}>FamPay, Paytm Wallet, Amazon Pay, etc.</Text>
              </View>
              <Switch
                value={hasWallet}
                onValueChange={setHasWallet}
                trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1C1C1E' }}>Credit card</Text>
                <Text style={{ fontSize: 12, color: '#6E6E73' }}>Track limit & safe 30% usage cap</Text>
              </View>
              <Switch
                value={hasCreditCard}
                onValueChange={setHasCreditCard}
                trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Button fullWidth onPress={confirmPaymentSources}>
              Continue to Balances
            </Button>
          </View>
        </Modal>
      ) : null}

      {showSecondaryCountModal ? (
        <Modal
          open
          onClose={() => setShowSecondaryCountModal(false)}
          title="Secondary Currencies"
        >
          <View style={{ gap: 16 }}>
            <Text style={{ fontSize: 15, color: '#3A3A3C' }}>
              How many secondary currencies do you want to track?
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
              <Pressable
                onPress={() => setPendingSecondaryCount((n) => Math.max(1, n - 1))}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: '#F2F2F7',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#1C1C1E' }}>−</Text>
              </Pressable>
              <Text style={{ fontSize: 40, fontWeight: '800', color: '#007AFF', minWidth: 48, textAlign: 'center' }}>
                {pendingSecondaryCount}
              </Text>
              <Pressable
                onPress={() => setPendingSecondaryCount((n) => Math.min(CURRENCIES.length - 1, n + 1))}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: '#F2F2F7',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#1C1C1E' }}>+</Text>
              </Pressable>
            </View>
            <Button
              fullWidth
              onPress={() => {
                setSecondaryCount(pendingSecondaryCount);
                setSecondaryEnabled(true);
                setSecondaryCurrencies((prev) => prev.slice(0, pendingSecondaryCount));
                setShowSecondaryCountModal(false);
              }}
            >
              Continue with {pendingSecondaryCount} {pendingSecondaryCount === 1 ? 'currency' : 'currencies'}
            </Button>
          </View>
        </Modal>
      ) : null}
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
    marginTop: 4,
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
    paddingHorizontal: 16,
    paddingVertical: 8,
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
    marginTop: 4,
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
