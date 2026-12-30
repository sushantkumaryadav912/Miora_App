import { type ReactNode, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, StatusBar, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Stop, Rect, Path, Circle, G, Text as SvgText } from 'react-native-svg';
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
            <RadialGradient id="glowBlue" cx="85%" cy="8%" r="55%" fx="85%" fy="8%">
              <Stop offset="0%" stopColor="#007AFF" stopOpacity="0.10" />
              <Stop offset="100%" stopColor="#EDF3F1" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="glowEmerald" cx="20%" cy="46%" r="60%" fx="20%" fy="46%">
              <Stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#EDF3F1" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="glowGlassGreen" cx="78%" cy="82%" r="55%" fx="78%" fy="82%">
              <Stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.18" />
              <Stop offset="100%" stopColor="#EDF3F1" stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* Soft ambient color washes */}
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowBlue)" />
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowEmerald)" />
          <Rect x="0" y="0" width="400" height="840" fill="url(#glowGlassGreen)" />

          {/* Delicate light-emerald glass watermark pattern */}
          <G opacity={0.11}>
            <Circle cx="200" cy="410" r="145" stroke="#10B981" strokeWidth="1.5" fill="rgba(167, 243, 208, 0.16)" />
            <Circle cx="200" cy="410" r="115" stroke="#34D399" strokeWidth="1" fill="none" />
            <Path
              d="M200 295 L270 410 L200 525 L130 410 Z"
              stroke="#10B981"
              strokeWidth="1.4"
              fill="rgba(110, 231, 183, 0.14)"
            />
            <Path
              d="M-30 140 Q180 60 430 220"
              stroke="#34D399"
              strokeWidth="1.2"
              fill="none"
            />
            <Path
              d="M-30 680 Q210 590 430 760"
              stroke="#34D399"
              strokeWidth="1.2"
              fill="none"
            />
            <SvgText
              x="200"
              y="420"
              textAnchor="middle"
              fontSize="42"
              fontWeight="800"
              letterSpacing="12"
              fill="#059669"
              opacity={0.45}
            >
              MIORA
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
