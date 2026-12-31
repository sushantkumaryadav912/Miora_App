import { type ReactNode, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, StatusBar, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Rect, Path, G, Text as SvgText } from 'react-native-svg';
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

export function AppShell({ activeTab, onTabChange, children }: Readonly<AppShellProps>) {
  const [quickSpendOpen, setQuickSpendOpen] = useState(false);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      {/* App-wide subtle ambient lighting + light glass-emerald watermark (never obstructs content) */}
      <View pointerEvents="none" style={styles.ambientLayer}>
        {Platform.OS === 'web' ? (
          <>
            <View style={styles.ambientOrbBlue} />
            <View style={styles.ambientOrbMint} />
            <View style={styles.ambientOrbIndigo} />
          </>
        ) : null}
        <Svg width="100%" height="100%" viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="glowIndigo" cx="18%" cy="14%" r="55%" fx="18%" fy="14%">
              <Stop offset="0%" stopColor="#6D6BF8" stopOpacity="0.11" />
              <Stop offset="100%" stopColor="#EEF5F3" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="glowCyan" cx="55%" cy="44%" r="58%" fx="55%" fy="44%">
              <Stop offset="0%" stopColor="#5BC8FA" stopOpacity="0.13" />
              <Stop offset="100%" stopColor="#EEF5F3" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="glowMint" cx="84%" cy="76%" r="58%" fx="84%" fy="76%">
              <Stop offset="0%" stopColor="#7EF5B8" stopOpacity="0.20" />
              <Stop offset="100%" stopColor="#EEF5F3" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="mioraRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#6D6BF8" stopOpacity="0.85" />
              <Stop offset="48%" stopColor="#5BC8FA" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.95" />
            </LinearGradient>
            <LinearGradient id="mioraRibbonBack" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#4F46E5" stopOpacity="0.45" />
              <Stop offset="55%" stopColor="#38BDF8" stopOpacity="0.45" />
              <Stop offset="100%" stopColor="#34D399" stopOpacity="0.55" />
            </LinearGradient>
          </Defs>

          {/* Soft ambient washes matching the Miora logo palette */}
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowIndigo)" />
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowCyan)" />
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowMint)" />

          {/* Faint Miora ribbon "M" emblem + lowercase wordmark watermark */}
          <G opacity={0.13}>
            {/* Left back fold + leg */}
            <Path
              d="M92 430 L92 346 C92 308 136 296 158 326 L200 382"
              stroke="url(#mioraRibbonBack)"
              strokeWidth="44"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Right front fold + leg */}
            <Path
              d="M308 430 L308 346 C308 308 264 296 242 326 L200 382"
              stroke="url(#mioraRibbon)"
              strokeWidth="44"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Continuous flowing ribbon cross */}
            <Path
              d="M92 348 C108 296 146 300 198 378 C210 396 226 396 238 378 C264 338 292 296 308 348"
              stroke="url(#mioraRibbon)"
              strokeWidth="30"
              strokeLinecap="round"
              fill="none"
              opacity={0.7}
            />
            {/* Subtle lowercase wordmark matching icon.png */}
            <SvgText
              x="200"
              y="502"
              textAnchor="middle"
              fontSize="44"
              fontWeight="700"
              letterSpacing="4"
              fill="#10B981"
              opacity={0.55}
            >
              miora
            </SvgText>
          </G>
        </Svg>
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

function NavButton({
  tab,
  active,
  onClick,
}: Readonly<{ tab: { key: Tab; label: string; icon: typeof Home }; active: boolean; onClick: () => void }>) {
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
    backgroundColor: '#EDF4F1',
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
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.78)' : '#FFFFFF',
    borderRadius: 32,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.9)' : '#E6ECF5',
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
    paddingHorizontal: 4,
  },
  navButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 22,
    width: '100%',
  },
  // Glassmorphic active item style - perfectly rounded and fitted
  glassActiveItem: {
    backgroundColor: 'rgba(0, 122, 255, 0.12)',
    borderRadius: 22,
  },
  navText: {
    fontSize: 12,
    marginTop: 4,
    letterSpacing: -0.35,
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
