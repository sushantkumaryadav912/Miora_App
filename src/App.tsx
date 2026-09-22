import { useState, useEffect, useCallback } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { WorkspaceProvider } from '@/hooks/useWorkspaceData';
import { AuthScreen } from '@/screens/AuthScreen';
import { Onboarding } from '@/screens/Onboarding';
import { AppShell, type Tab } from '@/components/AppShell';
import { Dashboard } from '@/screens/Dashboard';
import { ActivityScreen } from '@/screens/ActivityScreen';
import { BudgetScreen } from '@/screens/BudgetScreen';
import { GoalsScreen } from '@/screens/GoalsScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { DashboardSkeleton } from '@/components/skeletons/DashboardSkeleton';

/**
 * Back-stack order for the Android hardware back button.
 * When the user presses back from any tab, we navigate toward 'dashboard'.
 * Pressing back on 'dashboard' lets Android handle it (double-press to exit).
 */
const TAB_BACK_ORDER: Tab[] = ['profile', 'goals', 'budget', 'activity', 'dashboard'];

function AppContent() {
  const { user, profile, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // ─────────────────────────────────────────────────────────────
  // Android hardware back button — navigate through tab stack
  // ─────────────────────────────────────────────────────────────
  const handleBackPress = useCallback(() => {
    if (!user) return false; // On auth/unauthenticated screens: let OS handle (exit)

    if (activeTab !== 'dashboard') {
      // Find next tab toward dashboard in the back-order list
      const idx = TAB_BACK_ORDER.indexOf(activeTab);
      const previousTab =
        idx !== -1 && idx + 1 < TAB_BACK_ORDER.length
          ? TAB_BACK_ORDER[idx + 1]
          : 'dashboard';
      setActiveTab(previousTab);
      return true; // Consumed — prevent app exit
    }

    // Already on dashboard → don't consume (OS shows "press again to exit" or exits)
    return false;
  }, [activeTab, user]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
    return () => sub.remove();
  }, [handleBackPress]);

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <AppShell activeTab="dashboard" onTabChange={() => {}}>
        <DashboardSkeleton />
      </AppShell>
    );
  }

  if (!user) return <AuthScreen />;
  if (user && profile && !profile.onboarding_completed) {
    return <Onboarding onComplete={() => {}} />;
  }

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'dashboard' && <Dashboard onNavigate={(tab) => setActiveTab(tab)} />}
      {activeTab === 'activity' && <ActivityScreen />}
      {activeTab === 'budget' && <BudgetScreen />}
      {activeTab === 'goals' && <GoalsScreen />}
      {activeTab === 'profile' && <ProfileScreen onBack={() => setActiveTab('dashboard')} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={styles.flex}>
      <AuthProvider>
        <WorkspaceProvider>
          <AppContent />
        </WorkspaceProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
});
