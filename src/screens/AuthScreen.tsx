import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, StatusBar, Image } from 'react-native';
import { Mail, Lock, User as UserIcon, Eye, EyeOff } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '@/context/AuthContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

type AuthScreenProps = {
  onSuccess?: () => void;
};

function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.62z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </Svg>
  );
}

export function AuthScreen({}: AuthScreenProps) {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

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

  async function handleGoogleAuth() {
    setError(null);
    setGoogleSubmitting(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setError(result.error);
      setGoogleSubmitting(false);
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
            <Image
              source={require('../../public/icon.png')}
              style={styles.appLogoImage}
              resizeMode="contain"
            />
            <Text style={styles.appName}>Miora</Text>
            <Text style={styles.subtitle}>
              {mode === 'signin' ? 'Welcome back' : 'Start your financial journey'}
            </Text>
          </View>

          <View style={styles.formCard}>
            <View style={styles.form}>
              {/* Google OAuth Button */}
              <Button
                variant="outline"
                fullWidth
                size="lg"
                onPress={handleGoogleAuth}
                loading={googleSubmitting}
                disabled={submitting || googleSubmitting}
                style={styles.googleBtn}
              >
                <View style={styles.googleBtnContent}>
                  <GoogleIcon size={20} />
                  <Text style={styles.googleBtnText}>
                    {mode === 'signin' ? 'Log in with Google' : 'Sign up with Google'}
                  </Text>
                </View>
              </Button>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with email</Text>
                <View style={styles.dividerLine} />
              </View>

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

              <Button
                onPress={handleSubmit}
                fullWidth
                size="lg"
                loading={submitting}
                disabled={submitting || googleSubmitting}
              >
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
  appLogoImage: {
    width: 72,
    height: 72,
    borderRadius: 18,
    marginBottom: 12,
  },
  appName: {
    fontSize: 32,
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
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  form: {
    gap: 12,
  },
  googleBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D1D6',
    borderWidth: 1,
    borderRadius: 14,
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E5EA',
  },
  dividerText: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  errorBox: {
    backgroundColor: '#FFECEB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FFC0BD',
    marginBottom: 2,
  },
  errorText: {
    fontSize: 13,
    color: '#FF3B30',
    textAlign: 'center',
    fontWeight: '500',
  },
  switchBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 2,
  },
  switchText: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '500',
  },
});
