import { useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AuthScreen } from '@/screens/AuthScreen';
import { Onboarding } from '@/screens/Onboarding';
import { AppShell, type Tab } from '@/components/AppShell';
import { Dashboard } from '@/screens/Dashboard';
import { ActivityScreen } from '@/screens/ActivityScreen';
import { BudgetScreen } from '@/screens/BudgetScreen';
import { GoalsScreen } from '@/screens/GoalsScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';

function AppContent() {
  const { user, profile, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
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
        <AppContent />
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
