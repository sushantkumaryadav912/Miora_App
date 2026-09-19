import { useState } from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet } from 'react-native';
import { LogOut, Moon, Sun, Wallet, Shield, Bell, HelpCircle } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { formatMoney } from '@/lib/currencies';
import { getInitials } from '@/lib/format';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';

export function ProfileScreen() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const [darkMode, setDarkMode] = useState(true);
  const [editingMoney, setEditingMoney] = useState(false);
  const [monthlyAmount, setMonthlyAmount] = useState(String(profile?.monthly_amount ?? ''));
  const [savingsAmount, setSavingsAmount] = useState(String(profile?.savings_amount ?? ''));
  const [savingMoney, setSavingMoney] = useState(false);

  async function handleSaveMoney() {
    setSavingMoney(true);
    try {
      await updateProfile({
        monthly_amount: parseFloat(monthlyAmount) || 0,
        savings_amount: parseFloat(savingsAmount) || 0,
      });
      setEditingMoney(false);
    } catch (err) {
      console.error('Failed to update:', err);
    }
    setSavingMoney(false);
  }

  if (!profile) return null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Profile</Text>

      {/* User info card */}
      <Card padding="lg">
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(profile.display_name)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{profile.display_name}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{profile.email}</Text>
          </View>
        </View>
      </Card>

      {/* Financial model */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Financial model</Text>
        <Card padding="none">
          <Row icon={<Wallet size={18} color="#38bdf8" />} label="Monthly income" value={formatMoney(profile.monthly_amount, profile.currency)} />
          <Row icon={<Shield size={18} color="#34d399" />} label="Monthly savings" value={formatMoney(profile.savings_amount, profile.currency)} />
          <Row icon={<Shield size={18} color="#fbbf24" />} label="Emergency target" value={formatMoney(profile.emergency_target, profile.currency)} />
          <Row icon={<Shield size={18} color="#818cf8" />} label="Emergency monthly" value={formatMoney(profile.emergency_monthly, profile.currency)} />
          <View style={styles.editBtnBox}>
            <Button size="sm" variant="secondary" fullWidth onPress={() => setEditingMoney(true)}>
              Edit financial model
            </Button>
          </View>
        </Card>
      </View>

      {/* Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <Card padding="none">
          <View style={styles.row}>
            <View style={styles.rowIconCircle}>
              {darkMode ? <Moon size={18} color="#38bdf8" /> : <Sun size={18} color="#fbbf24" />}
            </View>
            <Text style={styles.rowLabel}>Dark mode</Text>
            <Switch
              value={darkMode}
              onValueChange={setDarkMode}
              trackColor={{ false: '#334155', true: '#0284c7' }}
              thumbColor="#ffffff"
            />
          </View>
          <Row icon={<Bell size={18} color="#94a3b8" />} label="Notifications" value="Coming soon" />
          <Row icon={<HelpCircle size={18} color="#94a3b8" />} label="Help & support" value="Coming soon" />
        </Card>
      </View>

      {/* Sign out */}
      <Button variant="danger" fullWidth size="lg" onPress={signOut}>
        Sign out
      </Button>

      <Text style={styles.versionText}>
        Miora Mobile v1.0 • Secure & Private
      </Text>

      {/* Edit money modal */}
      {editingMoney ? (
        <Modal open onClose={() => setEditingMoney(false)} title="Edit financial model">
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
              Save changes
            </Button>
          </View>
        </Modal>
      ) : null}
    </ScrollView>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIconCircle}>
        {icon}
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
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
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  userEmail: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  rowIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#f8fafc',
  },
  rowValue: {
    fontSize: 14,
    color: '#94a3b8',
  },
  editBtnBox: {
    padding: 12,
  },
  versionText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 8,
  },
  modalForm: {
    gap: 12,
  },
});
