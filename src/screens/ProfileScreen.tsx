import { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Wallet, Shield, Bell, HelpCircle, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Target, Edit3, Camera, Check, ChevronDown, ChevronUp, FolderPlus, Plus, Trash2 } from 'lucide-react-native';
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
import {
  scheduleDailyReminderNotification,
  scheduleBudgetAlertNotification,
  scheduleBillReminderNotification,
  triggerAllNotifications,
  requestNotificationPermission,
} from '@/lib/notifications';
import type { Category, RecurringExpense, Goal } from '@/types';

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
  const { categories, recurring, goals, refreshCategories } = useWorkspaceData();

  // Customization & editing states
  const [editingProfileCard, setEditingProfileCard] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [avatarColor, setAvatarColor] = useState(profile?.photo_url ?? AVATAR_COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Financial model editing states
  const [editingMoney, setEditingMoney] = useState(false);
  const [monthlyAmount, setMonthlyAmount] = useState(String(profile?.monthly_amount ?? ''));
  const [savingsAmount, setSavingsAmount] = useState(String(profile?.savings_amount ?? ''));
  const [savingMoney, setSavingMoney] = useState(false);

  // Category management states
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);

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

  if (!profile) return null;

  const currentAvatarBg = (profile.photo_url && profile.photo_url.startsWith('#'))
    ? profile.photo_url
    : '#007AFF';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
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

        {/* Financial Model */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Financial Model</Text>
          <Card padding="none">
            <Row icon={<Wallet size={18} color="#007AFF" />} label="Monthly income" value={formatMoney(profile.monthly_amount, profile.currency)} />
            <Row icon={<Shield size={18} color="#34C759" />} label="Monthly savings" value={formatMoney(profile.savings_amount, profile.currency)} />
            <Row icon={<Shield size={18} color="#FF9500" />} label="Emergency target" value={formatMoney(profile.emergency_target, profile.currency)} />
            <Row icon={<Shield size={18} color="#5856D6" />} label="Emergency monthly" value={formatMoney(profile.emergency_monthly, profile.currency)} />
            <View style={styles.editBtnBox}>
              <Button size="sm" variant="secondary" fullWidth onPress={() => setEditingMoney(true)}>
                Edit financial model
              </Button>
            </View>
          </Card>
        </View>

        {/* Categories & Schedule Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Categories & Schedule</Text>
          <Card padding="none">
            <Row
              icon={<FolderPlus size={18} color="#007AFF" />}
              label="Manage categories"
              value={`${categories.length} active`}
              onPress={() => setShowCategoriesModal(true)}
            />
            <Row
              icon={<CalendarIcon size={18} color="#007AFF" />}
              label="Payment Calendar"
              value={`${recurring.length} recurring`}
              onPress={() => setShowCalendarModal(true)}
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

        {/* Modal 3c: Payment Calendar Sheet (75% height) */}
        {showCalendarModal ? (
          <Modal open onClose={() => setShowCalendarModal(false)} title="Payment & Goals Schedule" heightPercent="75%">
            <ProfilePaymentCalendar recurring={recurring} goals={goals} currency={profile.currency} />
          </Modal>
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
                    answer="Safe to Spend = Monthly Income - Protected Savings - Committed Recurring Bills - Current Month Expenses."
                  />
                  <FaqItem
                    question="How do category spending limits work?"
                    answer="Set monthly limits for categories like Food or Shopping. As you log expenses, progress bars turn green, orange, and red if you exceed your limit."
                  />
                  <FaqItem
                    question="How do I pause or manage recurring expenses?"
                    answer="Navigate to the Budget screen -> Recurring Expenses section. Tap the pause/play icon next to any subscription to toggle or resume it."
                  />
                  <FaqItem
                    question="How do savings goals work?"
                    answer="Create custom goals in the Goals tab with target amounts and dates. You can add one-time contributions anytime to reach your target faster."
                  />
                  <FaqItem
                    question="Can I edit my monthly income and savings?"
                    answer="Yes, open Profile -> Edit Financial Model to adjust your monthly income, monthly savings, or emergency fund targets."
                  />
                  <FaqItem
                    question="Is my financial data encrypted & private?"
                    answer="Yes! All your transactions, budgets, and goals are encrypted and accessible strictly by your authenticated account."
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
    </KeyboardAvoidingView>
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

function getRecurringForDate(recurring: RecurringExpense[], targetDate: Date): RecurringExpense[] {
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth();
  const targetDay = targetDate.getDate();
  const targetDayOfWeek = targetDate.getDay();
  const targetTime = new Date(targetYear, targetMonth, targetDay).getTime();

  return recurring.filter((rec) => {
    // Start date check
    if (rec.start_date) {
      const parts = rec.start_date.split('-');
      if (parts.length === 3) {
        const startDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
        if (targetTime < startDate) return false;
      }
    }

    // End date check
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

    // Monthly
    const refDay = refDate.getDate();
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const expectedDay = Math.min(refDay, daysInTargetMonth);
    return targetDay === expectedDay;
  });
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

function getItemsForDate(
  recurring: RecurringExpense[],
  goals: Goal[],
  targetDate: Date
): { rec: RecurringExpense[]; goals: Goal[] } {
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
    if (g.monthly_contribution > 0 && targetDay === 1 && g.current_amount < g.target_amount) {
      return true;
    }
    return false;
  });

  return { rec: matchedRec, goals: matchedGoals };
}

type CalFilter = 'all' | 'recurring' | 'goals';

function ProfilePaymentCalendar({
  recurring,
  goals,
  currency,
}: {
  recurring: RecurringExpense[];
  goals: Goal[];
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
    const map: Record<number, { rec: RecurringExpense[]; goals: Goal[] }> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const res = getItemsForDate(recurring, goals, date);
      if (res.rec.length > 0 || res.goals.length > 0) {
        map[d] = res;
      }
    }
    return map;
  }, [recurring, goals, year, month, daysInMonth]);

  const selectedDateObj = new Date(year, month, Math.min(selectedDay, daysInMonth));
  const selectedData = dayMap[selectedDay] || { rec: [], goals: [] };

  const showRec = filter === 'all' || filter === 'recurring';
  const showGoals = filter === 'all' || filter === 'goals';

  const selectedRecList = showRec ? selectedData.rec : [];
  const selectedGoalsList = showGoals ? selectedData.goals : [];
  const totalSelectedCount = selectedRecList.length + selectedGoalsList.length;

  const allMonthEvents = useMemo(() => {
    const list: { day: number; type: 'recurring' | 'goal'; rec?: RecurringExpense; goal?: Goal }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      if (dayMap[d]) {
        if (showRec) {
          dayMap[d].rec.forEach((rec) => list.push({ day: d, type: 'recurring', rec }));
        }
        if (showGoals) {
          dayMap[d].goals.forEach((goal) => list.push({ day: d, type: 'goal', goal }));
        }
      }
    }
    return list;
  }, [dayMap, daysInMonth, showRec, showGoals]);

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
    <ScrollView style={styles.calSheetScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.calSheetContainer}>
        {/* Header with Navigation */}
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

        {/* Filter Pills: All | Payments | Goals */}
        <View style={styles.filterPillRow}>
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
        </View>

        {/* Weekday Labels */}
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
                {(hasRec || hasGoals) ? (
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
            </View>
          ) : (
            <View style={styles.emptyDayBox}>
              <Text style={styles.noPaymentsText}>No recurring payments or goal targets on this date.</Text>
            </View>
          )}

          {/* All Month Events Summary */}
          {allMonthEvents.length > 0 ? (
            <View style={styles.allMonthBox}>
              <Text style={styles.allMonthHeader}>
                All Events in {currentDate.toLocaleDateString('en-US', { month: 'long' })} ({allMonthEvents.length})
              </Text>
              <View style={styles.paymentsList}>
                {allMonthEvents.map(({ day, type, rec, goal }, i) => {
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
                  return null;
                })}
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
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
});
