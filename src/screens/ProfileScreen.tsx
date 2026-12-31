import { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet, BackHandler } from 'react-native';
import { Wallet, Shield, Bell, HelpCircle, ChevronLeft, Edit3, Camera, Check, ChevronDown, ChevronUp, FolderPlus, PieChart, Users, FileText, Lock, Trash2, AlertTriangle, Calendar } from 'lucide-react-native';
import { addDoc, updateDoc, deleteDoc, getDocs, doc } from 'firebase/firestore';
import { EmailAuthProvider, reauthenticateWithCredential, deleteUser } from 'firebase/auth';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { db, userCollection } from '@/lib/firebase';
import { uploadImageToCloudinary, buildCloudinaryAvatarUrl } from '@/lib/cloudinary';
import { formatMoney, CURRENCIES } from '@/lib/currencies';
import { getCategoryIcon, CATEGORY_ICONS, CATEGORY_COLORS } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar, AVATAR_ICONS, encodeIconAvatar, parseAvatarValue } from '@/components/ui/Avatar';
import { SlideToConfirm } from '@/components/SlideToConfirm';
import * as ImagePicker from 'expo-image-picker';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { AnalysisScreen } from '@/screens/AnalysisScreen';
import { DebtsScreen } from '@/screens/DebtsScreen';
import {
  scheduleNightlyBehaviorReport,
  cancelNightlyBehaviorReport,
  scheduleBudgetAlertNotification,
  scheduleBillReminderNotification,
  triggerAllNotifications,
  requestNotificationPermission,
} from '@/lib/notifications';
import type { Category, CurrencyAccountConfig } from '@/types';

type ProfileScreenProps = {
  onBack?: () => void;
};

const AVATAR_COLORS = [
  '#007AFF', // System Blue
  '#34C759', // System Green
  '#FF9500', // System Orange
  '#AF52DE', // System Purple
  '#FF2D55', // System Pink
  '#5856D6', // System Indigo
  '#5AC8FA', // System Teal
];

export function ProfileScreen({ onBack }: ProfileScreenProps) {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { categories, refreshCategories } = useWorkspaceData();

  // Customization & editing states
  const [editingProfileCard, setEditingProfileCard] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [avatarColor, setAvatarColor] = useState(parseAvatarValue(profile?.photo_url, AVATAR_COLORS[0]).bgColor);
  const [avatarDraft, setAvatarDraft] = useState<string>(profile?.photo_url ?? AVATAR_COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Financial model editing states
  const [editingMoney, setEditingMoney] = useState(false);
  const [cashBalance, setCashBalance] = useState(String(profile?.cash_balance ?? ''));
  const [bankUpiBalance, setBankUpiBalance] = useState(
    String(
      typeof profile?.bank_upi_balance === 'number'
        ? profile.bank_upi_balance
        : typeof profile?.cash_balance === 'number'
        ? ''
        : profile?.current_balance ?? ''
    )
  );
  const [wallets, setWallets] = useState<{ id: string; name: string; balance: string; currency: string }[]>(
    (profile?.wallet_balances ?? []).map((w) => ({
      id: w.id,
      name: w.name,
      balance: String(w.balance ?? 0),
      currency: w.currency || profile?.currency || 'INR',
    }))
  );
  const [creditCardLimit, setCreditCardLimit] = useState(String(profile?.credit_card_limit ?? ''));
  const [creditCardCapPercent, setCreditCardCapPercent] = useState(String(profile?.credit_card_cap_percent ?? 30));
  const [creditCardUsed, setCreditCardUsed] = useState(String(profile?.credit_card_used ?? ''));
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
  const [secondaryDrafts, setSecondaryDrafts] = useState<
    Record<string, { cash: string; bankUpi: string; cardLimit: string; cardCap: string; cardUsed: string; monthly: string }>
  >(() => {
    const init: Record<string, { cash: string; bankUpi: string; cardLimit: string; cardCap: string; cardUsed: string; monthly: string }> = {};
    Object.entries(profile?.secondary_accounts ?? {}).forEach(([code, cfg]) => {
      init[code] = {
        cash: String(cfg.cash_balance ?? ''),
        bankUpi: String(cfg.bank_upi_balance ?? ''),
        cardLimit: String(cfg.credit_card_limit ?? ''),
        cardCap: String(cfg.credit_card_cap_percent ?? 30),
        cardUsed: String(cfg.credit_card_used ?? ''),
        monthly: String(cfg.monthly_amount ?? ''),
      };
    });
    return init;
  });
  const [monthlyAmount, setMonthlyAmount] = useState(String(profile?.monthly_amount ?? ''));
  const [salaryDay, setSalaryDay] = useState(String(profile?.salary_day ?? '1'));
  const [savingsAmount, setSavingsAmount] = useState(String(profile?.savings_amount ?? ''));
  const [rolloverEnabled, setRolloverEnabled] = useState(profile?.rollover_enabled ?? false);
  const [initialRolloverAmount, setInitialRolloverAmount] = useState(
    String(profile?.initial_rollover_amount ?? '')
  );
  const [savingMoney, setSavingMoney] = useState(false);

  // True when user has toggled rollover ON but never set a seed yet
  const needsRolloverSeed = rolloverEnabled && !profile?.rollover_seed_set;

  // Category management states
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);

  // Analytics & Debts state
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showDebts, setShowDebts] = useState(false);

  // Notifications modal states
  const [showNotifications, setShowNotifications] = useState(false);
  const [dailyReminders, setDailyReminders] = useState(profile?.nightly_report_enabled ?? true);
  const [nightlyHour, setNightlyHour] = useState<number>(profile?.nightly_report_hour ?? 23);
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [billReminders, setBillReminders] = useState(true);

  // Help & support modal states
  const [showHelp, setShowHelp] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);
  const [supportSent, setSupportSent] = useState(false);

  // Legal & account states
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [requiresRecentLogin, setRequiresRecentLogin] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // ─────────────────────────────────────────────────────────────
  // Android hardware back button — navigate through sub-screens
  // ─────────────────────────────────────────────────────────────
  const handleProfileBack = useCallback(() => {
    if (showPrivacyPolicy) { setShowPrivacyPolicy(false); return true; }
    if (showTerms) { setShowTerms(false); return true; }
    if (showAnalysis) { setShowAnalysis(false); return true; }
    if (showDebts) { setShowDebts(false); return true; }
    // Close any open modals before exiting profile
    if (editingProfileCard) { setEditingProfileCard(false); return true; }
    if (editingMoney) { setEditingMoney(false); return true; }
    if (showCategoriesModal) { setShowCategoriesModal(false); return true; }
    if (showNotifications) { setShowNotifications(false); return true; }
    if (showHelp) { setShowHelp(false); return true; }
    if (showDeleteAccount) { setShowDeleteAccount(false); return true; }
    // Back to dashboard
    if (onBack) { onBack(); return true; }
    return false;
  }, [
    showPrivacyPolicy, showTerms, showAnalysis, showDebts,
    editingProfileCard, editingMoney, showCategoriesModal,
    showNotifications, showHelp, showDeleteAccount, onBack,
  ]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleProfileBack);
    return () => sub.remove();
  }, [handleProfileBack]);

  async function handlePickPhoto() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || 'image/jpeg';
          setAvatarDraft(`data:${mime};base64,${asset.base64}`);
        } else if (asset.uri) {
          setAvatarDraft(asset.uri);
        }
      }
    } catch (err) {
      console.error('Failed to pick profile image:', err);
    }
  }

  async function handleSaveProfile() {
    if (!displayName.trim() || !user) return;
    setSavingProfile(true);
    try {
      let finalPhotoUrl = avatarDraft || avatarColor;

      // Upload local image once to Cloudinary (unsigned preset); Cloudinary handles resizing & optimization on delivery
      const isLocalPhoto =
        finalPhotoUrl.startsWith('file://') ||
        finalPhotoUrl.startsWith('content://') ||
        finalPhotoUrl.startsWith('blob:') ||
        finalPhotoUrl.startsWith('data:image/');

      if (isLocalPhoto) {
        const uploaded = await uploadImageToCloudinary(finalPhotoUrl, {
          assetFolder: 'miora/avatars',
          publicIdPrefix: `avatar-${user.uid}`,
        });
        finalPhotoUrl = buildCloudinaryAvatarUrl(uploaded.secureUrl, 256);
      }

      await updateProfile({
        display_name: displayName.trim(),
        photo_url: finalPhotoUrl,
      });
      setAvatarDraft(finalPhotoUrl);
      setEditingProfileCard(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
    setSavingProfile(false);
  }

  async function handleSaveMoney() {
    setSavingMoney(true);
    try {
      const seedAmt = parseFloat(initialRolloverAmount) || 0;
      const parsedCash = parseFloat(cashBalance) || 0;
      const parsedBankUpi = parseFloat(bankUpiBalance) || 0;
      const parsedWallets = wallets
        .filter((w) => w.name.trim())
        .map((w) => ({
          id: w.id,
          name: w.name.trim(),
          balance: parseFloat(w.balance) || 0,
          currency: w.currency || profile?.currency || 'INR',
        }));
      const primaryCurrency = profile?.currency || 'INR';
      const totalLiquid =
        parsedCash +
        parsedBankUpi +
        parsedWallets
          .filter((w) => w.currency === primaryCurrency)
          .reduce((s, w) => s + w.balance, 0);
      const activeSecondary = secondaryEnabled ? secondaryCurrencies : [];
      const secondaryAccounts: Record<string, CurrencyAccountConfig> = {};
      activeSecondary.forEach((code) => {
        const d = secondaryDrafts[code];
        const existingWallets = profile?.secondary_accounts?.[code]?.wallet_balances ?? [];
        secondaryAccounts[code] = {
          currency: code,
          cash_balance: parseFloat(d?.cash ?? '') || 0,
          bank_upi_balance: parseFloat(d?.bankUpi ?? '') || 0,
          wallet_balances: existingWallets,
          credit_card_limit: Math.max(0, parseFloat(d?.cardLimit ?? '') || 0),
          credit_card_cap_percent: Math.min(100, Math.max(1, parseFloat(d?.cardCap ?? '') || 30)),
          credit_card_used: Math.max(0, parseFloat(d?.cardUsed ?? '') || 0),
          monthly_amount: parseFloat(d?.monthly ?? '') || 0,
        };
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const updates: Record<string, any> = {
        current_balance: totalLiquid,
        cash_balance: parsedCash,
        bank_upi_balance: parsedBankUpi,
        // Keep single combined balance authoritative when edited from Profile
        bank_accounts: [],
        wallet_balances: parsedWallets,
        secondary_currencies: activeSecondary,
        secondary_accounts: secondaryAccounts,
        credit_card_limit: Math.max(0, parseFloat(creditCardLimit) || 0),
        credit_card_cap_percent: Math.min(100, Math.max(1, parseFloat(creditCardCapPercent) || 30)),
        credit_card_used: Math.max(0, parseFloat(creditCardUsed) || 0),
        monthly_amount: parseFloat(monthlyAmount) || 0,
        salary_day: Math.min(31, Math.max(1, parseInt(salaryDay) || 1)),
        savings_amount: parseFloat(savingsAmount) || 0,
        rollover_enabled: rolloverEnabled,
      };
      // First time enabling rollover — persist the user-provided seed amount
      if (rolloverEnabled && !profile?.rollover_seed_set) {
        updates.initial_rollover_amount = seedAmt;
        updates.rollover_seed_set = true;
      }
      // If user disables rollover, clear seed so it re-prompts on next enable
      if (!rolloverEnabled && profile?.rollover_seed_set) {
        updates.rollover_seed_set = false;
        updates.initial_rollover_amount = 0;
      }
      await updateProfile(updates);
      setEditingMoney(false);
    } catch (err) {
      console.error('Failed to update money model:', err);
    }
    setSavingMoney(false);
  }

  async function handleSendSupport() {
    if (!supportMessage.trim() || !user) return;
    setSendingSupport(true);
    try {
      const now = new Date().toISOString();
      await addDoc(userCollection(user.uid, 'support_tickets'), {
        user_id: user.uid,
        email: profile?.email ?? user.email ?? '',
        display_name: profile?.display_name ?? 'User',
        message: supportMessage.trim(),
        status: 'open',
        created_at: now,
      });
      setSendingSupport(false);
      setSupportSent(true);
      setTimeout(() => {
        setSupportSent(false);
        setSupportMessage('');
        setShowHelp(false);
      }, 1500);
    } catch (err) {
      console.error('Failed to submit support ticket:', err);
      setSendingSupport(false);
    }
  }

  const isDeleteConfirmed = deleteConfirmText.trim().toUpperCase() === 'DELETE';

  async function handleDeleteAccount() {
    if (!user || !isDeleteConfirmed) return;
    setDeletingAccount(true);
    setDeleteError('');

    try {
      const isPasswordUser = user.providerData.some((p) => p.providerId === 'password');

      // 1. Re-authenticate FIRST for password users when required
      if (requiresRecentLogin && isPasswordUser && deletePassword.trim()) {
        try {
          const credential = EmailAuthProvider.credential(user.email || '', deletePassword.trim());
          await reauthenticateWithCredential(user, credential);
        } catch (reauthErr: unknown) {
          console.error('Re-auth failed:', reauthErr);
          setDeleteError('Incorrect password. Please verify your password and try again.');
          setDeletingAccount(false);
          return;
        }
      }

      // 2. Check recent sign-in BEFORE wiping Firestore so data isn't orphaned if Auth refuses deletion
      const lastSignInMs = user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0;
      const isSessionStale = !lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000;

      if (isSessionStale && !requiresRecentLogin) {
        if (isPasswordUser) {
          setRequiresRecentLogin(true);
          setDeleteError('Security verification required: Please enter your password below, then slide to permanently delete your account.');
        } else {
          setDeleteError('For security, please sign out, sign back in, and immediately try deleting your account so Firebase Authentication can remove it too.');
        }
        setDeletingAccount(false);
        return;
      }

      // 3. Wipe all Firestore subcollections in parallel
      const subcollections = ['transactions', 'categories', 'recurring', 'goals', 'debts', 'support_tickets'];
      await Promise.allSettled(
        subcollections.map(async (sub) => {
          try {
            const snap = await getDocs(userCollection(user.uid, sub));
            await Promise.allSettled(
              snap.docs.map((d) => deleteDoc(doc(db, 'users', user.uid, sub, d.id)))
            );
          } catch (subErr) {
            console.warn(`Could not clear subcollection ${sub}:`, subErr);
          }
        })
      );

      // 4. Delete the top-level user profile document
      try {
        await deleteDoc(doc(db, 'users', user.uid));
      } catch (userDocErr) {
        console.warn('Could not clear user document:', userDocErr);
      }

      // 5. Permanently delete the Firebase Authentication user (modular SDK)
      try {
        await deleteUser(user);
        // Firebase onAuthStateChanged will now emit null and redirect to AuthScreen
      } catch (authErr: unknown) {
        const code = (authErr as { code?: string })?.code;
        if (code === 'auth/requires-recent-login') {
          if (isPasswordUser) {
            setRequiresRecentLogin(true);
            setDeleteError('Security verification required: Please enter your account password below, then slide again to delete your Firebase Authentication account.');
          } else {
            setDeleteError('Your data was cleared, but Firebase Authentication requires a fresh login to delete your account. Please sign out, sign back in, and delete again.');
          }
          setDeletingAccount(false);
          return;
        }
        const msg = authErr instanceof Error ? authErr.message : 'Unknown auth error';
        console.error('Firebase Auth deletion failed:', authErr);
        setDeleteError(`Could not delete Firebase Authentication account (${msg}). Please try again after signing in freshly.`);
      }
    } catch (err: unknown) {
      console.error('Account deletion encountered an issue:', err);
      setDeleteError('Deletion encountered an issue. Please try again or tap Erase Data & Sign Out below.');
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleWipeAndSignOut() {
    if (!user) return;
    setDeletingAccount(true);
    setDeleteError('');
    try {
      const subcollections = ['transactions', 'categories', 'recurring', 'goals', 'debts', 'support_tickets'];
      await Promise.allSettled(
        subcollections.map(async (sub) => {
          try {
            const snap = await getDocs(userCollection(user.uid, sub));
            await Promise.allSettled(
              snap.docs.map((d) => deleteDoc(doc(db, 'users', user.uid, sub, d.id)))
            );
          } catch (e) {
            console.warn(`Wipe subcollection ${sub} failed:`, e);
          }
        })
      );
      try {
        await deleteDoc(doc(db, 'users', user.uid));
      } catch (e) {
        console.warn('Wipe user doc failed:', e);
      }
      await signOut();
    } catch (err) {
      console.error('Wipe data failed:', err);
      await signOut();
    } finally {
      setDeletingAccount(false);
    }
  }

  if (showPrivacyPolicy) {
    return <PrivacyPolicyScreen onBack={() => setShowPrivacyPolicy(false)} />;
  }

  if (showTerms) {
    return <TermsScreen onBack={() => setShowTerms(false)} />;
  }

  if (showAnalysis) {
    return <AnalysisScreen onBack={() => setShowAnalysis(false)} />;
  }

  if (showDebts) {
    return <DebtsScreen onBack={() => setShowDebts(false)} />;
  }

  if (!profile) return null;

  const currentAvatarBg = (profile.photo_url && profile.photo_url.startsWith('#'))
    ? profile.photo_url
    : '#007AFF';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Sleek iOS Top Header Bar */}
        <View style={styles.topHeaderBar}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.backButton}>
              <ChevronLeft size={22} color="#007AFF" strokeWidth={2.4} />
              <Text style={styles.backButtonText}>Home</Text>
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* User Info Card (Interactive to customize display name & avatar) */}
        <Card padding="lg" onPress={() => setEditingProfileCard(true)}>
          <View style={styles.profileHeaderRow}>
            <View style={{ position: 'relative' }}>
              <Avatar
                photoUrl={profile.photo_url}
                name={profile.display_name}
                size={64}
                fallbackColor={currentAvatarBg}
              />
              <View style={styles.cameraIconBadge}>
                <Camera size={12} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.userInfoCol}>
              <View style={styles.userNameRow}>
                <Text style={styles.userName}>{profile.display_name}</Text>
                <Edit3 size={15} color="#007AFF" style={{ marginLeft: 8 }} />
              </View>
              <Text style={styles.userEmail} numberOfLines={1}>{profile.email}</Text>
              <Text style={styles.editHint}>Tap to customize profile</Text>
            </View>
          </View>
        </Card>

        {/* Insights & Analytics */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Insights & Analytics</Text>
          <Card padding="none">
            <Row
              icon={<PieChart size={18} color="#007AFF" />}
              label="Expense Analysis"
              value="Charts & Trends"
              onPress={() => setShowAnalysis(true)}
            />
            <Row
              icon={<Users size={18} color="#007AFF" />}
              label="Friends & Family Dues"
              value="Debts & Loans"
              onPress={() => setShowDebts(true)}
            />
          </Card>
        </View>

        {/* Financial Model */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Financial Model</Text>
          <Card padding="none">
            <Row icon={<Wallet size={18} color="#34C759" />} label="Cash in hand" value={formatMoney(profile.cash_balance ?? 0, profile.currency)} />
            <Row
              icon={<Wallet size={18} color="#007AFF" />}
              label="Bank & UPI"
              value={formatMoney(
                typeof profile.bank_upi_balance === 'number'
                  ? profile.bank_upi_balance
                  : typeof profile.cash_balance === 'number'
                  ? 0
                  : profile.current_balance ?? 0,
                profile.currency
              )}
            />
            {(profile.wallet_balances ?? []).map((w) => {
              const wCurrency = w.currency || profile.currency;
              return (
                <Row
                  key={w.id}
                  icon={<Wallet size={18} color="#FF9500" />}
                  label={wCurrency !== profile.currency ? `${w.name} (${wCurrency})` : w.name}
                  value={formatMoney(w.balance ?? 0, wCurrency)}
                />
              );
            })}
            {(profile.credit_card_limit ?? 0) > 0 ? (
              <Row
                icon={<Shield size={18} color="#5856D6" />}
                label="Credit card limit"
                value={`${formatMoney(profile.credit_card_limit ?? 0, profile.currency)} (${profile.credit_card_cap_percent ?? 30}% cap)`}
              />
            ) : null}
            <Row
              icon={<Wallet size={18} color="#10B981" />}
              label="Secondary currencies"
              value={
                (profile.secondary_currencies?.length ?? 0) > 0
                  ? (profile.secondary_currencies ?? []).join(', ')
                  : 'None · Tap to add'
              }
              onPress={() => setEditingMoney(true)}
            />
            <Row icon={<Wallet size={18} color="#34C759" />} label="Monthly salary" value={formatMoney(profile.monthly_amount, profile.currency)} />
            <Row
              icon={<Calendar size={18} color="#FF9500" />}
              label="Salary payday"
              value={`${(profile.salary_day ?? 1) === 1 ? '1st' : `${profile.salary_day ?? 1}th`} of month`}
            />
            <Row icon={<Shield size={18} color="#34C759" />} label="Monthly savings" value={formatMoney(profile.savings_amount, profile.currency)} />
            <Row
              icon={<Shield size={18} color="#5856D6" />}
              label="Surplus rollover"
              value={
                !profile.rollover_enabled
                  ? 'Disabled'
                  : !profile.rollover_seed_set
                    ? 'Tap to set up'
                    : `Active · ${formatMoney(profile.initial_rollover_amount ?? 0, profile.currency)} seed`
              }
              onPress={() => setEditingMoney(true)}
            />
            <Row icon={<Shield size={18} color="#FF9500" />} label="Emergency target" value={formatMoney(profile.emergency_target, profile.currency)} />
            <Row icon={<Shield size={18} color="#5856D6" />} label="Emergency monthly" value={formatMoney(profile.emergency_monthly, profile.currency)} />
            <View style={styles.editBtnBox}>
              <Button size="sm" variant="secondary" fullWidth onPress={() => setEditingMoney(true)}>
                Edit financial model
              </Button>
            </View>
          </Card>
        </View>

        {/* Categories Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Expense Categories</Text>
          <Card padding="none">
            <Row
              icon={<FolderPlus size={18} color="#007AFF" />}
              label="Manage categories"
              value={`${categories.length} active`}
              onPress={() => setShowCategoriesModal(true)}
            />
          </Card>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <Card padding="none">
            <Row
              icon={<Bell size={18} color="#007AFF" />}
              label="Notifications"
              value="On"
              onPress={() => setShowNotifications(true)}
            />
            <Row
              icon={<HelpCircle size={18} color="#007AFF" />}
              label="Help & support"
              value="FAQ & Contact"
              onPress={() => setShowHelp(true)}
            />
          </Card>
        </View>

        {/* Legal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <Card padding="none">
            <Row
              icon={<Lock size={18} color="#5856D6" />}
              label="Privacy Policy"
              value="How we use your data"
              onPress={() => setShowPrivacyPolicy(true)}
            />
            <Row
              icon={<FileText size={18} color="#5856D6" />}
              label="Terms & Conditions"
              value="Usage agreement"
              onPress={() => setShowTerms(true)}
            />
          </Card>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: '#FF3B30' }]}>Danger Zone</Text>
          <Card padding="none">
            <Pressable
              onPress={() => setShowDeleteAccount(true)}
              style={({ pressed }) => [styles.dangerRow, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.rowIconCircle, { backgroundColor: '#FFF0EF' }]}>
                <Trash2 size={18} color="#FF3B30" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.dangerRowLabel}>Delete Account</Text>
                <Text style={styles.dangerRowSub}>Permanently delete all your data</Text>
              </View>
            </Pressable>
          </Card>
        </View>

        {/* Sign out */}
        <Button variant="danger" fullWidth size="lg" onPress={signOut}>
          Sign out
        </Button>

        <Text style={styles.versionText}>
          Miora Mobile v1.0 • Secure & Private
        </Text>

        {/* Delete Account Confirmation Modal */}
        {showDeleteAccount ? (
          <Modal
            open
            onClose={() => {
              setShowDeleteAccount(false);
              setDeleteConfirmText('');
              setDeletePassword('');
              setRequiresRecentLogin(false);
              setDeleteError('');
            }}
            title="Delete Account"
          >
            <View style={styles.modalForm}>
              <View style={styles.deleteWarningBox}>
                <AlertTriangle size={28} color="#FF3B30" />
                <Text style={styles.deleteWarningTitle}>This action is irreversible</Text>
                <Text style={styles.deleteWarningDesc}>
                  All your transactions, budget categories, recurring commitments, savings goals, and debt records will be permanently deleted and cannot be recovered.
                </Text>
              </View>

              <Text style={styles.deleteConfirmLabel}>
                Type <Text style={{ fontWeight: '800', color: '#FF3B30' }}>DELETE</Text> to confirm
              </Text>
              <Input
                label=""
                placeholder="Type DELETE here"
                value={deleteConfirmText}
                onChangeText={(txt) => {
                  setDeleteConfirmText(txt);
                  if (deleteError) setDeleteError('');
                }}
                autoCapitalize="characters"
              />

              {!isDeleteConfirmed ? (
                <Pressable
                  onPress={() => setDeleteConfirmText('DELETE')}
                  style={({ pressed }) => [styles.quickFillBtn, pressed && { opacity: 0.7 }]}
                >
                  <Text style={styles.quickFillText}>Tap here to auto-fill DELETE</Text>
                </Pressable>
              ) : (
                <View style={styles.confirmedPill}>
                  <Check size={14} color="#34C759" strokeWidth={3} />
                  <Text style={styles.confirmedPillText}>Confirmed</Text>
                </View>
              )}

              {requiresRecentLogin ? (
                <View style={styles.reauthBox}>
                  <Text style={styles.reauthLabel}>Enter your password to verify ownership:</Text>
                  <Input
                    label=""
                    placeholder="Enter your account password"
                    secureTextEntry
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                  />
                </View>
              ) : null}

              {deleteError ? (
                <Text style={styles.deleteErrorText}>{deleteError}</Text>
              ) : null}

              <SlideToConfirm
                label={
                  requiresRecentLogin
                    ? 'Slide to verify & delete'
                    : 'Slide to delete account'
                }
                onConfirm={handleDeleteAccount}
                loading={deletingAccount}
                disabled={deletingAccount || !isDeleteConfirmed || (requiresRecentLogin && !deletePassword.trim())}
              />

              {requiresRecentLogin ? (
                <Button
                  fullWidth
                  variant="secondary"
                  onPress={handleWipeAndSignOut}
                  loading={deletingAccount}
                  disabled={deletingAccount}
                >
                  Erase All Financial Data & Sign Out
                </Button>
              ) : null}
            </View>
          </Modal>
        ) : null}

        {/* Modal 1: Customize Profile (Name, Photo Upload, Gaming Icons & Color) */}
        {editingProfileCard ? (
          <Modal open onClose={() => setEditingProfileCard(false)} title="Customize Profile">
            <View style={styles.modalForm}>
              <View style={styles.avatarPreviewCenter}>
                <Avatar
                  photoUrl={avatarDraft}
                  name={displayName || profile.display_name}
                  size={80}
                  fallbackColor={avatarColor}
                />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <Pressable
                    onPress={handlePickPhoto}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: '#007AFF',
                    }}
                  >
                    <Camera size={14} color="#FFFFFF" />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
                      Upload Photo
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setAvatarDraft(avatarColor)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: '#F2F2F7',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#1C1C1E' }}>
                      Use Initials
                    </Text>
                  </Pressable>
                </View>
              </View>

              <Text style={styles.avatarPreviewHint}>Gaming & Character Icons</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                {AVATAR_ICONS.map(({ key, label, Icon }) => {
                  const parsed = parseAvatarValue(avatarDraft, avatarColor);
                  const selected = parsed.kind === 'icon' && parsed.iconKey === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setAvatarDraft(encodeIconAvatar(key, avatarColor))}
                      style={{
                        width: 56,
                        paddingVertical: 8,
                        borderRadius: 12,
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: selected ? '#EAF3FF' : '#F2F2F7',
                        borderWidth: 1.5,
                        borderColor: selected ? '#007AFF' : 'transparent',
                      }}
                    >
                      <Icon size={20} color={selected ? '#007AFF' : '#1C1C1E'} strokeWidth={2} />
                      <Text style={{ fontSize: 12, fontWeight: selected ? '700' : '500', color: selected ? '#007AFF' : '#6E6E73' }} numberOfLines={1}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.avatarPreviewHint}>Accent Color</Text>
              <View style={styles.colorsRow}>
                {AVATAR_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => {
                      setAvatarColor(c);
                      const parsed = parseAvatarValue(avatarDraft, c);
                      if (parsed.kind === 'icon' && parsed.iconKey) {
                        setAvatarDraft(encodeIconAvatar(parsed.iconKey, c));
                      } else if (parsed.kind === 'initials') {
                        setAvatarDraft(c);
                      }
                    }}
                    style={[styles.colorChip, { backgroundColor: c }, avatarColor === c && styles.colorChipSelected]}
                  >
                    {avatarColor === c ? <Check size={16} color="#FFFFFF" strokeWidth={3} /> : null}
                  </Pressable>
                ))}
              </View>

              <Input
                label="Display Name"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your display name"
              />

              <Button
                fullWidth
                onPress={handleSaveProfile}
                loading={savingProfile}
                disabled={savingProfile || !displayName.trim()}
              >
                Save Profile
              </Button>
            </View>
          </Modal>
        ) : null}

        {/* Modal 2: Edit Financial Model */}
        {editingMoney ? (
          <Modal open onClose={() => setEditingMoney(false)} title="Edit Financial Model">
            <View style={styles.modalForm}>
              <Input
                label={`Cash in hand (${profile.currency})`}
                keyboardType="numeric"
                value={cashBalance}
                onChangeText={setCashBalance}
                hint="Physical cash balance"
              />
              <Input
                label={`Bank & UPI balance (${profile.currency})`}
                keyboardType="numeric"
                value={bankUpiBalance}
                onChangeText={setBankUpiBalance}
                hint="Combined bucket — UPI deducts from bank"
              />

              <Text style={[styles.toggleTitle, { marginTop: 4 }]}>App Wallets & Foreign Accounts</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {['FamPay', 'Paytm Wallet', 'Amazon Pay', 'PhonePe Wallet'].map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      if (wallets.some((w) => w.name.toLowerCase() === preset.toLowerCase())) return;
                      setWallets((prev) => [...prev, { id: `${Date.now()}-${preset}`, name: preset, balance: '', currency: profile.currency }]);
                    }}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: '#EAF3FF',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#007AFF' }}>+ {preset}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() =>
                    setWallets((prev) => [
                      ...prev,
                      { id: `${Date.now()}-custom`, name: '', balance: '', currency: profile.currency },
                    ])
                  }
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: '#007AFF',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>+ Custom Wallet</Text>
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
                        backgroundColor: w.currency !== profile.currency ? '#FFF3E0' : '#F2F2F7',
                        borderWidth: 1,
                        borderColor: w.currency !== profile.currency ? '#FF9500' : '#E5E5EA',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: w.currency !== profile.currency ? '#C77000' : '#1C1C1E' }}>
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

              <Text style={[styles.toggleTitle, { marginTop: 4 }]}>Credit Card</Text>
              <Input
                label={`Total limit (${profile.currency})`}
                keyboardType="numeric"
                value={creditCardLimit}
                onChangeText={setCreditCardLimit}
                placeholder="e.g. 2000"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Input
                    label="Safe cap (%)"
                    keyboardType="numeric"
                    value={creditCardCapPercent}
                    onChangeText={setCreditCardCapPercent}
                    placeholder="30"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`Starting used (${profile.currency})`}
                    keyboardType="numeric"
                    value={creditCardUsed}
                    onChangeText={setCreditCardUsed}
                    placeholder="0"
                  />
                </View>
              </View>

              {/* Secondary Currencies (gated behind toggle so modal stays clean) */}
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Secondary Currencies</Text>
                  <Text style={styles.toggleSub}>Track extra currencies separately from {profile.currency}</Text>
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
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {CURRENCIES.filter((c) => c.code !== profile.currency).map((c) => {
                      const active = secondaryCurrencies.includes(c.code);
                      const atLimit = !active && secondaryCurrencies.length >= secondaryCount;
                      return (
                        <Pressable
                          key={c.code}
                          onPress={() => {
                            if (active) {
                              setSecondaryCurrencies((prev) => prev.filter((x) => x !== c.code));
                              return;
                            }
                            if (atLimit) return;
                            setSecondaryCurrencies((prev) => [...prev, c.code]);
                            setSecondaryDrafts((prev) =>
                              prev[c.code]
                                ? prev
                                : {
                                    ...prev,
                                    [c.code]: { cash: '', bankUpi: '', cardLimit: '', cardCap: '30', cardUsed: '', monthly: '' },
                                  }
                            );
                          }}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 999,
                            backgroundColor: active ? '#007AFF' : '#F2F2F7',
                            borderWidth: 1,
                            borderColor: active ? '#007AFF' : '#E5E5EA',
                            opacity: atLimit ? 0.45 : 1,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#1C1C1E' }}>
                            {c.symbol} {c.code}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {secondaryCurrencies.map((code) => {
                    const sym = CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
                    const d = secondaryDrafts[code] ?? { cash: '', bankUpi: '', cardLimit: '', cardCap: '30', cardUsed: '', monthly: '' };
                    const patch = (next: Partial<typeof d>) =>
                      setSecondaryDrafts((prev) => ({
                        ...prev,
                        [code]: { ...(prev[code] ?? d), ...next },
                      }));
                    return (
                      <View
                        key={code}
                        style={{
                          backgroundColor: '#F7FAF9',
                          borderWidth: 1,
                          borderColor: '#D6EBE3',
                          borderRadius: 12,
                          padding: 12,
                          gap: 8,
                        }}
                      >
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#1C1C1E' }}>
                          {code} Accounts
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <Input
                              label={`Cash (${sym})`}
                              keyboardType="numeric"
                              value={d.cash}
                              onChangeText={(v) => patch({ cash: v })}
                              placeholder="0"
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Input
                              label={`Bank & UPI (${sym})`}
                              keyboardType="numeric"
                              value={d.bankUpi}
                              onChangeText={(v) => patch({ bankUpi: v })}
                              placeholder="0"
                            />
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <Input
                              label={`Card limit (${sym})`}
                              keyboardType="numeric"
                              value={d.cardLimit}
                              onChangeText={(v) => patch({ cardLimit: v })}
                              placeholder="0"
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Input
                              label="Safe cap (%)"
                              keyboardType="numeric"
                              value={d.cardCap}
                              onChangeText={(v) => patch({ cardCap: v })}
                              placeholder="30"
                            />
                          </View>
                        </View>
                        <Input
                          label={`Monthly income (${sym})`}
                          keyboardType="numeric"
                          value={d.monthly}
                          onChangeText={(v) => patch({ monthly: v })}
                          placeholder="0"
                        />
                      </View>
                    );
                  })}
                </>
              ) : null}
              <Input
                label={`Monthly salary / main income (${profile.currency})`}
                keyboardType="numeric"
                value={monthlyAmount}
                onChangeText={setMonthlyAmount}
                hint="Expected monthly salary or regular earnings"
              />
              <Input
                label="Salary arrival day of the month (1-31)"
                keyboardType="numeric"
                value={salaryDay}
                onChangeText={setSalaryDay}
                placeholder="e.g. 1, 5, 10, 25"
                hint="Day when your salary is credited each month"
              />
              <Input
                label={`Monthly savings (${profile.currency})`}
                keyboardType="numeric"
                value={savingsAmount}
                onChangeText={setSavingsAmount}
              />

              <View style={styles.rolloverBox}>
                <View style={styles.rolloverHeader}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.rolloverTitle}>Carry-Forward Surplus (Rollover)</Text>
                    <Text style={styles.rolloverDesc}>
                      {profile.rollover_seed_set
                        ? 'Automatically calculates unspent surplus from the previous month and adds it to your Safe-to-Spend.'
                        : 'Rolls unspent budget surplus into the next month. You\'ll enter your current surplus once to get started.'}
                    </Text>
                  </View>
                  <Switch
                    value={rolloverEnabled}
                    onValueChange={(v) => {
                      setRolloverEnabled(v);
                      if (!v) setInitialRolloverAmount('');
                    }}
                    trackColor={{ false: '#E5E5EA', true: '#34C759' }}
                  />
                </View>

                {/* First-time seed input: shown when rollover is ON but seed not yet confirmed */}
                {needsRolloverSeed ? (
                  <View style={styles.rolloverSeedBox}>
                    <Text style={styles.rolloverSeedTitle}>
                      💰 What's your current unspent surplus?
                    </Text>
                    <Text style={styles.rolloverSeedDesc}>
                      Enter the amount you have left over from last month (or your best estimate). This is only asked once — from next month onwards, Miora calculates it automatically from your transactions.
                    </Text>
                    <Input
                      label={`Opening surplus (${profile.currency})`}
                      keyboardType="numeric"
                      value={initialRolloverAmount}
                      onChangeText={setInitialRolloverAmount}
                      placeholder="e.g. 2500"
                    />
                  </View>
                ) : null}

                {/* Already seeded — show current status */}
                {rolloverEnabled && profile.rollover_seed_set ? (
                  <View style={styles.rolloverStatusRow}>
                    <Check size={14} color="#34C759" strokeWidth={3} />
                    <Text style={styles.rolloverStatusText}>
                      Seed set · {profile.initial_rollover_amount
                        ? `Opening surplus: ${profile.initial_rollover_amount.toLocaleString()} ${profile.currency}`
                        : 'Auto-calculating from transactions'}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Button fullWidth onPress={handleSaveMoney} loading={savingMoney} disabled={savingMoney}>
                Save Changes
              </Button>
            </View>
          </Modal>
        ) : null}

        {/* Modal 3: Manage Categories Sheet (75% height) */}
        {showCategoriesModal ? (
          <Modal open onClose={() => setShowCategoriesModal(false)} title="Manage Categories" heightPercent="75%">
            <View style={styles.modalForm}>
              <Button
                size="sm"
                fullWidth
                onPress={() => setShowAddCategory(true)}
              >
                + Add New Category
              </Button>

              <Text style={styles.subHeading}>Existing Categories ({categories.length})</Text>

              <View style={styles.categoriesList}>
                {categories.map((cat) => {
                  const Icon = getCategoryIcon(cat.icon);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setEditingCategory(cat)}
                      style={styles.categoryItemCard}
                    >
                      <View style={[styles.catIconCircle, { backgroundColor: cat.color + '20' }]}>
                        <Icon size={18} color={cat.color} />
                      </View>
                      <View style={styles.catDetailsCol}>
                        <Text style={styles.catName}>{cat.name}</Text>
                        <Text style={styles.catBudget}>
                          {cat.budget_limit > 0 ? `Budget: ${formatMoney(cat.budget_limit, profile.currency)}/mo` : 'No monthly limit set'}
                        </Text>
                      </View>
                      <Edit3 size={16} color="#007AFF" />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Modal>
        ) : null}

        {/* Modal 3b: Edit / Add Category Dialog */}
        {(showAddCategory || editingCategory) ? (
          <ProfileCategoryEditor
            category={editingCategory}
            uid={user?.uid ?? ''}
            onClose={() => { setShowAddCategory(false); setEditingCategory(null); }}
            onSaved={() => {
              refreshCategories();
              setShowAddCategory(false);
              setEditingCategory(null);
            }}
          />
        ) : null}

        {/* Modal 4: Notifications Settings */}
        {showNotifications ? (
          <Modal open onClose={() => setShowNotifications(false)} title="Notification Preferences">
            <View style={styles.modalForm}>
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Nightly Behavior Report</Text>
                  <Text style={styles.toggleSub}>
                    Daily spend summary at {nightlyHour === 0 ? '12:00 AM' : nightlyHour === 12 ? '12:00 PM' : nightlyHour > 12 ? `${nightlyHour - 12}:00 PM` : `${nightlyHour}:00 AM`}
                  </Text>
                </View>
                <Switch
                  value={dailyReminders}
                  onValueChange={async (val) => {
                    setDailyReminders(val);
                    await updateProfile({ nightly_report_enabled: val, nightly_report_hour: nightlyHour });
                    if (val) {
                      await requestNotificationPermission();
                      await scheduleNightlyBehaviorReport({ hour: nightlyHour, minute: 0 });
                    } else {
                      await cancelNightlyBehaviorReport();
                    }
                  }}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {dailyReminders ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: -4, marginBottom: 8 }}>
                  {[
                    { hour: 21, label: '9 PM' },
                    { hour: 22, label: '10 PM' },
                    { hour: 23, label: '11 PM' },
                    { hour: 0, label: '12 AM' },
                  ].map((opt) => {
                    const selected = nightlyHour === opt.hour;
                    return (
                      <Pressable
                        key={opt.hour}
                        onPress={async () => {
                          setNightlyHour(opt.hour);
                          await updateProfile({ nightly_report_enabled: true, nightly_report_hour: opt.hour });
                          await scheduleNightlyBehaviorReport({ hour: opt.hour, minute: 0 });
                        }}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 10,
                          alignItems: 'center',
                          backgroundColor: selected ? '#EAF3FF' : '#F2F2F7',
                          borderWidth: 1,
                          borderColor: selected ? '#007AFF' : '#E5E5EA',
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: selected ? '700' : '600', color: selected ? '#007AFF' : '#6E6E73' }}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Budget Limit Alerts</Text>
                  <Text style={styles.toggleSub}>Notify when category spending reaches 80%</Text>
                </View>
                <Switch
                  value={budgetAlerts}
                  onValueChange={async (val) => {
                    setBudgetAlerts(val);
                    if (val) {
                      await requestNotificationPermission();
                      await scheduleBudgetAlertNotification();
                    }
                  }}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Recurring Bill Alerts</Text>
                  <Text style={styles.toggleSub}>Remind 2 days before subscriptions due</Text>
                </View>
                <Switch
                  value={billReminders}
                  onValueChange={async (val) => {
                    setBillReminders(val);
                    if (val) {
                      await requestNotificationPermission();
                      await scheduleBillReminderNotification();
                    }
                  }}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Button
                variant="outline"
                fullWidth
                onPress={async () => {
                  setDailyReminders(true);
                  setBudgetAlerts(true);
                  setBillReminders(true);
                  await requestNotificationPermission();
                  await triggerAllNotifications();
                }}
                style={{ marginTop: 8 }}
              >
                🔔 Trigger All Notifications Now
              </Button>

              <Button fullWidth onPress={() => setShowNotifications(false)}>
                Done
              </Button>
            </View>
          </Modal>
        ) : null}

        {/* Secondary Currency Count Prompt Modal */}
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

        {/* Modal 5: Help & Support */}
        {showHelp ? (
          <Modal open onClose={() => setShowHelp(false)} title="Help & Support" heightPercent="75%">
            <View style={styles.modalForm}>
              {supportSent ? (
                <View style={styles.sentContainer}>
                  <View style={styles.sentCheckCircle}>
                    <Check size={28} color="#34C759" strokeWidth={3} />
                  </View>
                  <Text style={styles.sentTitle}>Message Received!</Text>
                  <Text style={styles.sentSub}>Our support team will get back to you shortly.</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.faqHeading}>Frequently Asked Questions</Text>
                  <FaqItem
                    question="How is Safe to Spend calculated?"
                    answer="Safe to Spend = (Monthly Income + Rollover Surplus) - Protected Savings - Committed Recurring Bills & EMIs - Current Month Expenses. It shows your exact disposable budget without risking your commitments."
                  />
                  <FaqItem
                    question="How does Unspent Surplus Rollover work?"
                    answer="If you spend less than your monthly budget, you can carry forward the leftover surplus into next month. Enable 'Carry forward unspent surplus' in Profile -> Edit Financial Model to automatically boost your next month's Safe to Spend."
                  />
                  <FaqItem
                    question="How do I track Friends & Family Debts & Dues?"
                    answer="Tap 'Friends & Family Dues' in Profile or Budget. You can track money lent (receivables) or borrowed (payables), view your net balance, filter active vs settled dues, and settle debts with 1 tap."
                  />
                  <FaqItem
                    question="Can I track Loans and recurring EMIs?"
                    answer="Yes! When adding or editing a recurring payment in the Budget tab, toggle 'This is a Loan / EMI' to specify the lender name, total installment count, and track your ongoing EMI progress."
                  />
                  <FaqItem
                    question="Where can I see visual spending charts & insights?"
                    answer="Navigate to Profile -> Visual Analytics & Breakdown. You'll find interactive donut charts, category breakdowns, timeframe filters (This Month, Last Month, 3 Months, Year), payment method stats (UPI, Cards, Cash), and top merchant leaderboards."
                  />
                  <FaqItem
                    question="How do 28-day mobile recharge cycles work?"
                    answer="In the Budget tab, when creating a recurring bill, select the 'Every 28 Days' frequency option. Miora automatically recalculates due dates every 4 weeks to match telecom recharge plans."
                  />
                  <FaqItem
                    question="How do Category Budget limits work?"
                    answer="Set monthly spending limits for categories in Profile -> Manage Categories or the Budget tab. As you log expenses, progress bars dynamically reflect your consumption and warn you before exceeding limits."
                  />
                  <FaqItem
                    question="How do Savings Goals and milestone contributions work?"
                    answer="Create custom savings goals with target amounts and dates in the Goals tab. You can make milestone contributions anytime to reach targets faster and track deadlines on the Schedule Calendar."
                  />
                  <FaqItem
                    question="Can I customize my monthly income, currency, or avatar?"
                    answer="Yes! Tap 'Edit Financial Model' in Profile to update your monthly income, savings targets, and currency, or tap your profile avatar to pick a custom theme color."
                  />
                  <FaqItem
                    question="Is my financial data encrypted & private?"
                    answer="Yes! All your transactions, recurring commitments, debts, and budgets are securely encrypted and accessible strictly by your authenticated account with isolated Firestore security rules."
                  />

                  <Text style={[styles.faqHeading, { marginTop: 12 }]}>Contact Support</Text>
                  <Input
                    label="Send us a message"
                    placeholder="Describe your issue or feedback..."
                    value={supportMessage}
                    onChangeText={setSupportMessage}
                    multiline
                    numberOfLines={3}
                    style={{ height: 80, textAlignVertical: 'top' }}
                  />

                  <Button
                    fullWidth
                    onPress={handleSendSupport}
                    loading={sendingSupport}
                    disabled={sendingSupport || !supportMessage.trim()}
                  >
                    Submit Feedback
                  </Button>
                </>
              )}
            </View>
          </Modal>
        ) : null}
      </ScrollView>
    </View>
  );
}

function ProfileCategoryEditor({ category, uid, onClose, onSaved }: {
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
    if (!uid || !name.trim()) return;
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
    <Modal open onClose={onClose} title={category ? 'Edit Category' : 'New Category'}>
      <View style={styles.modalForm}>
        <Input label="Category Name" value={name} onChangeText={setName} placeholder="e.g. Dining, Shopping, Bills" />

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
                style={[styles.colorChip, { backgroundColor: c }, color === c && styles.colorChipSelected]}
              />
            ))}
          </View>
        </View>

        <Input label="Monthly Budget Limit (optional)" keyboardType="numeric" value={budget} onChangeText={setBudget} placeholder="0" />

        <View style={styles.modalButtonsRow}>
          {category ? (
            <Button variant="danger" onPress={handleDelete} disabled={saving}>
              Delete
            </Button>
          ) : null}
          <Button fullWidth onPress={handleSave} loading={saving} disabled={saving || !name.trim()}>
            Save Category
          </Button>
        </View>
      </View>
    </Modal>
  );
}

// ──────────────────────────────────────────
// Privacy Policy Screen
// ──────────────────────────────────────────
function PrivacyPolicyScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={legalStyles.container}>
      <View style={legalStyles.header}>
        <Pressable onPress={onBack} style={legalStyles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <ChevronLeft size={22} color="#007AFF" strokeWidth={2.4} />
          <Text style={legalStyles.backText}>Profile</Text>
        </Pressable>
        <Text style={legalStyles.title}>Privacy Policy</Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView style={legalStyles.scroll} contentContainerStyle={legalStyles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={legalStyles.updated}>Last updated: September 2026</Text>

        <LegalSection title="1. Introduction">
          Miora ("we", "our", or "us") is committed to protecting your personal financial information. This Privacy Policy explains how we collect, use, and safeguard your data when you use the Miora application.
        </LegalSection>

        <LegalSection title="2. Data We Collect">
          We collect only the information you explicitly provide:{'\n\n'}
          • <Text style={legalStyles.bold}>Account Information</Text>: Name, email address, and optional profile photo color.{'\n'}
          • <Text style={legalStyles.bold}>Financial Data</Text>: Transaction amounts, categories, merchants, payment methods, and dates you log manually.{'\n'}
          • <Text style={legalStyles.bold}>Budget Configuration</Text>: Monthly income, savings targets, recurring expenses, savings goals, and debt records.{'\n'}
          • <Text style={legalStyles.bold}>Device Identifiers</Text>: Firebase Authentication UID used exclusively to isolate your data.
        </LegalSection>

        <LegalSection title="3. How We Use Your Data">
          Your data is used exclusively to:{'\n\n'}
          • Compute your real-time Safe-to-Spend budget.{'\n'}
          • Provide spending insights, analytics, and trend charts.{'\n'}
          • Store and sync your financial records securely across devices.{'\n'}
          • Deliver optional in-app notifications about your budget.{'\n\n'}
          We do <Text style={legalStyles.bold}>not</Text> sell, rent, or share your financial data with any third party.
        </LegalSection>

        <LegalSection title="4. Data Storage & Security">
          All your data is stored in Google Firebase Cloud Firestore, protected by server-side Security Rules that restrict access strictly to your authenticated account. Data is encrypted at rest and in transit using industry-standard TLS encryption.{'\n\n'}
          Access to your financial records is enforced by Firestore rules of the form:{'\n'}
          <Text style={legalStyles.code}>allow read, write: if request.auth.uid == userId</Text>
        </LegalSection>

        <LegalSection title="5. Data Retention">
          Your data is retained as long as your account remains active. Upon account deletion, all your data — including transactions, categories, goals, recurring expenses, and debt records — is permanently and irrecoverably deleted from our systems.
        </LegalSection>

        <LegalSection title="6. Third-Party Services">
          Miora uses the following third-party services:{'\n\n'}
          • <Text style={legalStyles.bold}>Google Firebase</Text>: Authentication, database, and hosting. Governed by Google's Privacy Policy (policies.google.com).{'\n'}
          • <Text style={legalStyles.bold}>Expo</Text>: Native mobile app runtime. No financial data is shared with Expo services.
        </LegalSection>

        <LegalSection title="7. Children's Privacy">
          Miora is not directed at children under the age of 13. We do not knowingly collect personal information from minors.
        </LegalSection>

        <LegalSection title="8. Your Rights">
          You have the right to:{'\n\n'}
          • <Text style={legalStyles.bold}>Access</Text> all financial data stored under your account via the app.{'\n'}
          • <Text style={legalStyles.bold}>Correct</Text> any inaccurate data by editing transactions, categories, or profile settings.{'\n'}
          • <Text style={legalStyles.bold}>Delete</Text> your entire account and all associated data permanently via Profile → Danger Zone → Delete Account.{'\n'}
          • <Text style={legalStyles.bold}>Contact us</Text> with data-related queries through the Help & Support section.
        </LegalSection>

        <LegalSection title="9. Changes to This Policy">
          We may update this Privacy Policy periodically. Significant changes will be communicated via an in-app notification. Continued use of Miora after changes constitutes acceptance of the updated policy.
        </LegalSection>

        <LegalSection title="10. Contact">
          For any privacy-related inquiries, please contact us through Profile → Help & Support within the app.
        </LegalSection>
      </ScrollView>
    </View>
  );
}

// ──────────────────────────────────────────
// Terms & Conditions Screen
// ──────────────────────────────────────────
function TermsScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={legalStyles.container}>
      <View style={legalStyles.header}>
        <Pressable onPress={onBack} style={legalStyles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <ChevronLeft size={22} color="#007AFF" strokeWidth={2.4} />
          <Text style={legalStyles.backText}>Profile</Text>
        </Pressable>
        <Text style={legalStyles.title}>Terms & Conditions</Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView style={legalStyles.scroll} contentContainerStyle={legalStyles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={legalStyles.updated}>Last updated: September 2026</Text>

        <LegalSection title="1. Acceptance of Terms">
          By downloading, installing, or using Miora ("the App"), you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use the App.
        </LegalSection>

        <LegalSection title="2. Description of Service">
          Miora is a personal money management application designed to help you track expenses, manage budgets, and monitor savings goals. Miora is a <Text style={legalStyles.bold}>personal finance tracking tool only</Text> and does not constitute financial, investment, tax, or legal advice.
        </LegalSection>

        <LegalSection title="3. User Accounts">
          • You must provide accurate, complete information when creating your account.{'\n'}
          • You are responsible for maintaining the security of your account credentials.{'\n'}
          • You are responsible for all activity that occurs under your account.{'\n'}
          • You must notify us immediately of any unauthorized access to your account.{'\n'}
          • Accounts are for individual use only and may not be shared.
        </LegalSection>

        <LegalSection title="4. Acceptable Use">
          You agree to use Miora only for lawful purposes. You must not:{'\n\n'}
          • Attempt to gain unauthorized access to any part of the service.{'\n'}
          • Reverse-engineer, decompile, or attempt to extract source code.{'\n'}
          • Use the app to store fraudulent or illegal financial records.{'\n'}
          • Interfere with the security or integrity of the platform.{'\n'}
          • Use automated scripts or bots to access the service.
        </LegalSection>

        <LegalSection title="5. Financial Disclaimer">
          Miora provides budgeting tools based on the data you input. We make no representations or warranties regarding the accuracy of budget calculations or financial projections.{'\n\n'}
          <Text style={legalStyles.bold}>Miora is not a bank, financial institution, or regulated financial services provider.</Text> Nothing in the App should be construed as financial, tax, or investment advice. Always consult a qualified professional for financial decisions.
        </LegalSection>

        <LegalSection title="6. Intellectual Property">
          All content, design, code, and trademarks in Miora are the exclusive property of Tivro Inc. You are granted a limited, non-exclusive, non-transferable license to use the App for personal, non-commercial purposes.
        </LegalSection>

        <LegalSection title="7. Data & Privacy">
          Your use of Miora is also governed by our Privacy Policy, which is incorporated into these Terms by reference. By using Miora, you consent to the data practices described in our Privacy Policy.
        </LegalSection>

        <LegalSection title="8. Service Availability">
          We strive to maintain high availability but do not guarantee that Miora will be available at all times. We reserve the right to modify, suspend, or discontinue any part of the service at any time without notice.
        </LegalSection>

        <LegalSection title="9. Limitation of Liability">
          To the maximum extent permitted by law, Tivro Inc. shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of Miora, including but not limited to loss of data, loss of revenue, or financial decisions made based on App data.
        </LegalSection>

        <LegalSection title="10. Account Termination">
          We reserve the right to suspend or terminate your account if you violate these Terms. You may terminate your account at any time via Profile → Danger Zone → Delete Account, which will permanently delete all your data.
        </LegalSection>

        <LegalSection title="11. Changes to Terms">
          We may update these Terms from time to time. Continued use of Miora after changes become effective constitutes your acceptance of the revised Terms.
        </LegalSection>

        <LegalSection title="12. Governing Law">
          These Terms are governed by applicable law. Any disputes arising out of these Terms shall be resolved in accordance with the laws of the jurisdiction in which Tivro Inc. is registered.
        </LegalSection>

        <LegalSection title="13. Contact">
          For any questions regarding these Terms, please contact us through Profile → Help & Support within the app.
        </LegalSection>
      </ScrollView>
    </View>
  );
}

function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={legalStyles.section}>
      <Text style={legalStyles.sectionTitle}>{title}</Text>
      <Text style={legalStyles.body}>{children}</Text>
    </View>
  );
}

const legalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.06)',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 60,
  },
  backText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '500',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    flex: 1,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 4,
  },
  updated: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 16,
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  body: {
    fontSize: 15,
    color: '#3C3C43',
    lineHeight: 21,
  },
  bold: {
    fontWeight: '700',
    color: '#1C1C1E',
  },
  code: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#5856D6',
    backgroundColor: '#F2F2F7',
  },
});

// ──────────────────────────────────────────
// FaqItem component
// ──────────────────────────────────────────
function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Pressable onPress={() => setExpanded(!expanded)} style={styles.faqCard}>
      <View style={styles.faqRow}>
        <Text style={styles.faqQuestion}>{question}</Text>
        {expanded ? <ChevronUp size={16} color="#8E8E93" /> : <ChevronDown size={16} color="#8E8E93" />}
      </View>
      {expanded ? <Text style={styles.faqAnswer}>{answer}</Text> : null}
    </Pressable>
  );
}

function Row({ icon, label, value, onPress }: { icon: React.ReactNode; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.rowIconCircle}>
        {icon}
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </Pressable>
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
    paddingBottom: 24,
    gap: 16,
  },
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 70,
  },
  backButtonText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '500',
    marginLeft: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  headerSpacer: {
    width: 70,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    position: 'relative',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  userInfoCol: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  userEmail: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  editHint: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
    marginTop: 4,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  rowIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  rowValue: {
    fontSize: 15,
    color: '#8E8E93',
  },
  editBtnBox: {
    padding: 12,
  },
  versionText: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
    paddingVertical: 8,
  },
  modalForm: {
    gap: 16,
  },
  subHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 8,
  },
  categoriesList: {
    gap: 8,
  },
  categoryItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    padding: 12,
    borderRadius: 12,
    gap: 12,
  },
  catIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catDetailsCol: {
    flex: 1,
  },
  catName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  catBudget: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3C3C43',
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
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  avatarPreviewCenter: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  avatarPreviewCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarPreviewText: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  avatarPreviewHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 4,
  },
  colorChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorChipSelected: {
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  toggleTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  toggleSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  faqHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 4,
  },
  faqCard: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQuestion: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1C1C1E',
    flex: 1,
  },
  faqAnswer: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 8,
    lineHeight: 16,
  },
  sentContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  sentCheckCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E7F9ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  sentTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  sentSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
    textAlign: 'center',
  },
  calSheetScroll: {
    maxHeight: 560,
  },
  calSheetContainer: {
    paddingBottom: 20,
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
    gap: 8,
  },
  calTodayBtn: {
    backgroundColor: '#EAF3FF',
    paddingHorizontal: 8,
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
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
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
    gap: 4,
    marginTop: 4,
  },
  paymentDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FF9500',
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
    marginBottom: 8,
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
    padding: 8,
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
    marginTop: 0,
  },
  calPaymentAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#007AFF',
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
    marginBottom: 8,
  },
  monthSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    gap: 8,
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
  filterPillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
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
  rolloverBox: {
    padding: 12,
    backgroundColor: '#E7F9ED',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#34C75930',
  },
  rolloverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rolloverTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  rolloverDesc: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 4,
    lineHeight: 16,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  dangerRowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FF3B30',
  },
  dangerRowSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 0,
  },
  deleteWarningBox: {
    backgroundColor: '#FFF0EF',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FF3B3030',
    marginBottom: 8,
  },
  deleteWarningTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FF3B30',
    textAlign: 'center',
  },
  deleteWarningDesc: {
    fontSize: 12,
    color: '#6E6E73',
    textAlign: 'center',
    lineHeight: 18,
  },
  deleteConfirmLabel: {
    fontSize: 15,
    color: '#1C1C1E',
    marginBottom: 4,
    fontWeight: '500',
  },
  deleteErrorText: {
    fontSize: 12,
    color: '#FF3B30',
    textAlign: 'center',
    marginTop: -4,
  },
  quickFillBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: -6,
    marginBottom: 4,
  },
  quickFillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  confirmedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E7F9ED',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: -6,
    marginBottom: 4,
  },
  confirmedPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34C759',
  },
  reauthBox: {
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FFE082',
    gap: 8,
    marginVertical: 4,
  },
  reauthLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7A5200',
  },
  rolloverSeedBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#EAF3FF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#007AFF30',
    gap: 8,
  },
  rolloverSeedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  rolloverSeedDesc: {
    fontSize: 12,
    color: '#3C3C43',
    lineHeight: 17,
  },
  rolloverStatusRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolloverStatusText: {
    fontSize: 12,
    color: '#34C759',
    fontWeight: '600',
    flex: 1,
  },
});
