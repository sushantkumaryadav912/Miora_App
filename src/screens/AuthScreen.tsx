import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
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
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <View style={styles.logoBox}>
            <View style={styles.iconCircle}>
              <Sparkles color="#ffffff" size={28} />
            </View>
            <Text style={styles.appName}>Miora</Text>
            <Text style={styles.subtitle}>
              {mode === 'signin' ? 'Welcome back' : 'Start your financial journey'}
            </Text>
          </View>

          <View style={styles.form}>
            {mode === 'signup' ? (
              <Input
                label="Name"
                placeholder="Your name"
                value={displayName}
                onChangeText={setDisplayName}
                leftIcon={<UserIcon size={18} color="#64748b" />}
              />
            ) : null}
            <Input
              label="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              leftIcon={<Mail size={18} color="#64748b" />}
            />
            <Input
              label="Password"
              secureTextEntry={!showPassword}
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              leftIcon={<Lock size={18} color="#64748b" />}
              rightIcon={
                <Pressable onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={18} color="#94a3b8" /> : <Eye size={18} color="#94a3b8" />}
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  logoBox: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  form: {
    gap: 12,
  },
  errorBox: {
    backgroundColor: '#450a0a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#991b1b',
  },
  errorText: {
    fontSize: 13,
    color: '#f87171',
    textAlign: 'center',
  },
  switchBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  switchText: {
    fontSize: 13,
    color: '#94a3b8',
  },
});
