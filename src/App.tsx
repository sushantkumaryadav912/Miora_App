import { useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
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

function AppContent() {
  const { user, profile, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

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
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
