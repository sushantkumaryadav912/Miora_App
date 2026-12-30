import { type ReactNode, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, StatusBar, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Home, Receipt, Wallet, Target, Plus } from 'lucide-react-native';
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
];

export function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const [quickSpendOpen, setQuickSpendOpen] = useState(false);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#EDF1F8" translucent={false} />
      {/* App-wide subtle ambient lighting backdrop */}
      <View pointerEvents="none" style={styles.ambientLayer}>
        <View style={styles.ambientOrbBlue} />
        <View style={styles.ambientOrbMint} />
        <View style={styles.ambientOrbIndigo} />
      </View>
      <View style={styles.mainContent}>
        {children}
      </View>

      {/* Floating iPhone-style Pill Navigation Bar */}
      <View style={styles.navWrapper}>
        <View style={styles.floatingNavBar}>
          {TABS.slice(0, 2).map((tab) => (
            <NavButton key={tab.key} tab={tab} active={activeTab === tab.key} onClick={() => onTabChange(tab.key)} />
          ))}

          {/* Center Plus FAB */}
          <View style={styles.fabContainer}>
            <Pressable
              onPress={() => setQuickSpendOpen(true)}
              style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
            >
              <Plus size={24} color="#FFFFFF" strokeWidth={2.8} />
            </Pressable>
          </View>

          {TABS.slice(2, 4).map((tab) => (
            <NavButton key={tab.key} tab={tab} active={activeTab === tab.key} onClick={() => onTabChange(tab.key)} />
          ))}
        </View>
      </View>

      <QuickSpend open={quickSpendOpen} onClose={() => setQuickSpendOpen(false)} />
    </SafeAreaView>
  );
}

function NavButton({ tab, active, onClick }: { tab: { key: Tab; label: string; icon: typeof Home }; active: boolean; onClick: () => void }) {
  const Icon = tab.icon;
  const color = active ? '#007AFF' : '#8E8E93';

  return (
    <Pressable
      onPress={onClick}
      style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
    >
      <View style={[styles.itemContainer, active && styles.glassActiveItem]}>
        <Icon size={19} color={color} strokeWidth={active ? 2.4 : 1.8} />
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.navText, { color, fontWeight: active ? '700' : '500' }]}
        >
          {tab.label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EDF1F8',
    overflow: 'hidden',
  },
  ambientLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'radial-gradient(circle at 85% 8%, rgba(0, 122, 255, 0.14) 0%, transparent 45%), radial-gradient(circle at 10% 42%, rgba(52, 199, 89, 0.10) 0%, transparent 42%), radial-gradient(circle at 82% 88%, rgba(88, 86, 214, 0.10) 0%, transparent 45%)',
        } as ViewStyle)
      : {}),
  },
  ambientOrbBlue: {
    position: 'absolute',
    top: -80,
    right: -64,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(0, 122, 255, 0.10)',
    ...(Platform.OS === 'web' ? ({ filter: 'blur(64px)' } as ViewStyle) : {}),
  },
  ambientOrbMint: {
    position: 'absolute',
    top: 280,
    left: -96,
    width: 256,
    height: 256,
    borderRadius: 128,
    backgroundColor: 'rgba(52, 199, 89, 0.08)',
    ...(Platform.OS === 'web' ? ({ filter: 'blur(64px)' } as ViewStyle) : {}),
  },
  ambientOrbIndigo: {
    position: 'absolute',
    bottom: -64,
    right: -72,
    width: 264,
    height: 264,
    borderRadius: 132,
    backgroundColor: 'rgba(88, 86, 214, 0.09)',
    ...(Platform.OS === 'web' ? ({ filter: 'blur(64px)' } as ViewStyle) : {}),
  },
  mainContent: {
    flex: 1,
  },
  navWrapper: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 8 : 12,
    backgroundColor: 'transparent',
  },
  floatingNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 32,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        }
      : {}),
    // iPhone floating pill shadow
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 10,
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  navButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 22,
    width: '92%',
    maxWidth: 72,
  },
  // Glassmorphic active item style - perfectly rounded and fitted
  glassActiveItem: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderWidth: 1.2,
    borderColor: 'rgba(0, 122, 255, 0.28)',
    borderTopColor: 'rgba(255, 255, 255, 0.95)',
    borderLeftColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
    borderRadius: 22,
  },
  navText: {
    fontSize: 12,
    marginTop: 2,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  fabContainer: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  fabPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.92 }],
  },
});

export type { Tab };
