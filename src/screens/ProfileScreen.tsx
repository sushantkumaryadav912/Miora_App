import { useState } from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet } from 'react-native';
import { Wallet, Shield, Bell, HelpCircle, ChevronLeft, Edit3, Camera, Check, ChevronDown, ChevronUp, FolderPlus, PieChart, Users } from 'lucide-react-native';
import { addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { db, userCollection } from '@/lib/firebase';
import { formatMoney } from '@/lib/currencies';
import { getInitials } from '@/lib/format';
import { getCategoryIcon, CATEGORY_ICONS, CATEGORY_COLORS } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { AnalysisScreen } from '@/screens/AnalysisScreen';
import { DebtsScreen } from '@/screens/DebtsScreen';
import {
  scheduleDailyReminderNotification,
  scheduleBudgetAlertNotification,
  scheduleBillReminderNotification,
  triggerAllNotifications,
  requestNotificationPermission,
} from '@/lib/notifications';
import type { Category } from '@/types';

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
  const [avatarColor, setAvatarColor] = useState(profile?.photo_url ?? AVATAR_COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Financial model editing states
  const [editingMoney, setEditingMoney] = useState(false);
  const [monthlyAmount, setMonthlyAmount] = useState(String(profile?.monthly_amount ?? ''));
  const [savingsAmount, setSavingsAmount] = useState(String(profile?.savings_amount ?? ''));
  const [rolloverEnabled, setRolloverEnabled] = useState(profile?.rollover_enabled ?? false);
  const [savingMoney, setSavingMoney] = useState(false);

  // Category management states
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);

  // Analytics & Debts state
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showDebts, setShowDebts] = useState(false);

  // Notifications modal states
  const [showNotifications, setShowNotifications] = useState(false);
  const [dailyReminders, setDailyReminders] = useState(true);
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [billReminders, setBillReminders] = useState(true);

  // Help & support modal states
  const [showHelp, setShowHelp] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);
  const [supportSent, setSupportSent] = useState(false);

  async function handleSaveProfile() {
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        display_name: displayName.trim(),
        photo_url: avatarColor,
      });
      setEditingProfileCard(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
    setSavingProfile(false);
  }

  async function handleSaveMoney() {
    setSavingMoney(true);
    try {
      await updateProfile({
        monthly_amount: parseFloat(monthlyAmount) || 0,
        savings_amount: parseFloat(savingsAmount) || 0,
        rollover_enabled: rolloverEnabled,
      });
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
            <View style={[styles.avatarCircle, { backgroundColor: currentAvatarBg }]}>
              <Text style={styles.avatarText}>{getInitials(profile.display_name)}</Text>
              <View style={styles.cameraIconBadge}>
                <Camera size={12} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.userInfoCol}>
              <View style={styles.userNameRow}>
                <Text style={styles.userName}>{profile.display_name}</Text>
                <Edit3 size={15} color="#007AFF" style={{ marginLeft: 6 }} />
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
            <Row icon={<Wallet size={18} color="#007AFF" />} label="Monthly income" value={formatMoney(profile.monthly_amount, profile.currency)} />
            <Row icon={<Shield size={18} color="#34C759" />} label="Monthly savings" value={formatMoney(profile.savings_amount, profile.currency)} />
            <Row icon={<Shield size={18} color="#5856D6" />} label="Surplus rollover" value={profile.rollover_enabled ? 'Enabled' : 'Disabled'} />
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

        {/* Sign out */}
        <Button variant="danger" fullWidth size="lg" onPress={signOut}>
          Sign out
        </Button>

        <Text style={styles.versionText}>
          Miora Mobile v1.0 • Secure & Private
        </Text>

        {/* Modal 1: Customize Profile (Name & Picture Color) */}
        {editingProfileCard ? (
          <Modal open onClose={() => setEditingProfileCard(false)} title="Customize Profile">
            <View style={styles.modalForm}>
              <View style={styles.avatarPreviewCenter}>
                <View style={[styles.avatarPreviewCircle, { backgroundColor: avatarColor }]}>
                  <Text style={styles.avatarPreviewText}>{getInitials(displayName || profile.display_name)}</Text>
                </View>
                <Text style={styles.avatarPreviewHint}>Choose Profile Color</Text>
              </View>

              <View style={styles.colorsRow}>
                {AVATAR_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setAvatarColor(c)}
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
                label={`Monthly income (${profile.currency})`}
                keyboardType="numeric"
                value={monthlyAmount}
                onChangeText={setMonthlyAmount}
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
                      Automatically rolls unspent budget from previous months into the new month's safe-to-spend pool.
                    </Text>
                  </View>
                  <Switch
                    value={rolloverEnabled}
                    onValueChange={setRolloverEnabled}
                    trackColor={{ false: '#E5E5EA', true: '#34C759' }}
                  />
                </View>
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
                  <Text style={styles.toggleTitle}>Daily Expense Reminders</Text>
                  <Text style={styles.toggleSub}>Get daily evening prompts to log expenses</Text>
                </View>
                <Switch
                  value={dailyReminders}
                  onValueChange={async (val) => {
                    setDailyReminders(val);
                    if (val) {
                      await requestNotificationPermission();
                      await scheduleDailyReminderNotification();
                    }
                  }}
                  trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
                  thumbColor="#FFFFFF"
                />
              </View>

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
    gap: 14,
  },
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    marginBottom: 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 70,
  },
  backButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
    marginLeft: 2,
  },
  headerTitle: {
    fontSize: 18,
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
    fontSize: 24,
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
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  editHint: {
    fontSize: 11,
    color: '#007AFF',
    fontWeight: '500',
    marginTop: 4,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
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
    fontSize: 14,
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
    gap: 14,
  },
  subHeading: {
    fontSize: 14,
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
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  catBudget: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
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
    fontSize: 28,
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
    gap: 10,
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
    marginTop: 2,
  },
  faqHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 4,
  },
  faqCard: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQuestion: {
    fontSize: 13,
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
    fontSize: 18,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  sentSub: {
    fontSize: 13,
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
    fontSize: 18,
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
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  weekDayText: {
    width: '14%',
    textAlign: 'center',
    fontSize: 11,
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
    fontSize: 14,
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
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  calPaymentMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 1,
  },
  calPaymentAmount: {
    fontSize: 14,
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
    fontSize: 14,
    fontWeight: '800',
    color: '#007AFF',
  },
  dateBadgeMonth: {
    fontSize: 9,
    fontWeight: '700',
    color: '#007AFF',
    textTransform: 'uppercase',
  },
  filterPillRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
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
  goalHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  goalBadgeText: {
    fontSize: 10,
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
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  rolloverDesc: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 2,
    lineHeight: 16,
  },
});
