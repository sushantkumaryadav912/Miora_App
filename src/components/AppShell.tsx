import { type ReactNode, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Home, Receipt, Wallet, Target, User as UserIcon, Plus } from 'lucide-react-native';
import { QuickSpend } from '@/components/QuickSpend';

type Tab = 'dashboard' | 'activity' | 'budget' | 'goals' | 'profile';

type AppShellProps = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  children: ReactNode;
};

const TABS: { key: Tab; label: string; icon: typeof Home }[] = [
  { key: 'dashboard', label: 'Home', icon: Home },
  { key: 'activity', label: 'Activity', icon: Receipt },
  { key: 'budget', label: 'Budget', icon: Wallet },
  { key: 'goals', label: 'Goals', icon: Target },
  { key: 'profile', label: 'Profile', icon: UserIcon },
];

export function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const [quickSpendOpen, setQuickSpendOpen] = useState(false);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      <View style={styles.mainContent}>
        {children}
      </View>

      {/* Bottom navigation bar */}
      <View style={styles.navBar}>
        {TABS.slice(0, 2).map((tab) => (
          <NavButton key={tab.key} tab={tab} active={activeTab === tab.key} onClick={() => onTabChange(tab.key)} />
        ))}

        {/* Center FAB */}
        <View style={styles.fabContainer}>
          <Pressable
            onPress={() => setQuickSpendOpen(true)}
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          >
            <Plus size={26} color="#ffffff" strokeWidth={2.5} />
          </Pressable>
        </View>

        {TABS.slice(2).map((tab) => (
          <NavButton key={tab.key} tab={tab} active={activeTab === tab.key} onClick={() => onTabChange(tab.key)} />
        ))}
      </View>

      <QuickSpend open={quickSpendOpen} onClose={() => setQuickSpendOpen(false)} />
    </SafeAreaView>
  );
}

function NavButton({ tab, active, onClick }: { tab: { key: Tab; label: string; icon: typeof Home }; active: boolean; onClick: () => void }) {
  const Icon = tab.icon;
  const color = active ? '#38bdf8' : '#64748b';

  return (
    <Pressable onPress={onClick} style={styles.navButton}>
      <Icon size={22} color={color} strokeWidth={active ? 2.5 : 2} />
      <Text style={[styles.navText, { color }]}>{tab.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  mainContent: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 64,
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingHorizontal: 8,
    position: 'relative',
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  navText: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },
  fabContainer: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    top: -16,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 3,
    borderColor: '#0f172a',
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
});

export type { Tab };
