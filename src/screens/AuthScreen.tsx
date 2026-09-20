import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { Mail, Lock, User as UserIcon, Eye, EyeOff, Sparkles } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

type AuthScreenProps = {
  onSuccess?: () => void;
};

export function AuthScreen({}: AuthScreenProps) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);

    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Please enter your name');
      setSubmitting(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      setSubmitting(false);
      return;
    }

    const result = mode === 'signin'
      ? await signIn(email.trim(), password)
      : await signUp(email.trim(), password, displayName.trim());

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.flex}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" translucent={false} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.logoBox}>
            <View style={styles.iconCircle}>
              <Sparkles color="#FFFFFF" size={28} />
            </View>
            <Text style={styles.appName}>Miora</Text>
            <Text style={styles.subtitle}>
              {mode === 'signin' ? 'Welcome back' : 'Start your financial journey'}
            </Text>
          </View>

          <View style={styles.formCard}>
            <View style={styles.form}>
              {mode === 'signup' ? (
                <Input
                  label="Name"
                  placeholder="Your name"
                  value={displayName}
                  onChangeText={setDisplayName}
                  leftIcon={<UserIcon size={18} color="#8E8E93" />}
                />
              ) : null}
              <Input
                label="Email"
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                leftIcon={<Mail size={18} color="#8E8E93" />}
              />
              <Input
                label="Password"
                secureTextEntry={!showPassword}
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                leftIcon={<Lock size={18} color="#8E8E93" />}
                rightIcon={
                  <Pressable onPress={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff size={18} color="#8E8E93" /> : <Eye size={18} color="#8E8E93" />}
                  </Pressable>
                }
              />

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Button onPress={handleSubmit} fullWidth size="lg" loading={submitting} disabled={submitting}>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </Button>

              <Pressable
                onPress={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); }}
                style={styles.switchBtn}
              >
                <Text style={styles.switchText}>
                  {mode === 'signin'
                    ? "Don't have an account? Sign up"
                    : 'Already have an account? Sign in'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  logoBox: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  appName: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 4,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  form: {
    gap: 8,
  },
  errorBox: {
    backgroundColor: '#FFECEB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FFC0BD',
    marginBottom: 6,
  },
  errorText: {
    fontSize: 13,
    color: '#FF3B30',
    textAlign: 'center',
    fontWeight: '500',
  },
  switchBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  switchText: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '500',
  },
});
