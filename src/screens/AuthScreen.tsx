import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  StatusBar,
  Image,
  BackHandler,
  Platform,
} from 'react-native';
import {
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  ChevronLeft,
  CheckSquare,
  Square,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

let GoogleAuthSession: typeof import('expo-auth-session/providers/google') | null = null;
let AuthSession: typeof import('expo-auth-session') | null = null;
try {
  const WebBrowser = require('expo-web-browser');
  if (WebBrowser && typeof WebBrowser.maybeCompleteAuthSession === 'function') {
    WebBrowser.maybeCompleteAuthSession();
  }
  GoogleAuthSession = require('expo-auth-session/providers/google');
  AuthSession = require('expo-auth-session');
} catch {}

const githubDiscovery = {
  authorizationEndpoint: 'https://github.com/login/oauth/authorize',
  tokenEndpoint: 'https://github.com/login/oauth/access_token',
  revocationEndpoint: 'https://github.com/settings/connections/applications',
};

type AuthScreenProps = {
  onSuccess?: () => void;
};

// ─────────────────────────────────────────────────────────────
// Google Icon SVG
// ─────────────────────────────────────────────────────────────
function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.62z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </Svg>
  );
}

// ─────────────────────────────────────────────────────────────
// GitHub Icon SVG
// ─────────────────────────────────────────────────────────────
function GithubIcon({ size = 18, color = '#24292F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </Svg>
  );
}

// ─────────────────────────────────────────────────────────────
// Inline legal viewer (Privacy Policy / Terms)
// ─────────────────────────────────────────────────────────────
type LegalView = 'privacy' | 'terms';

function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={legalStyles.section}>
      <Text style={legalStyles.sectionTitle}>{title}</Text>
      <Text style={legalStyles.body}>{children}</Text>
    </View>
  );
}

function PrivacyContent() {
  return (
    <>
      <Text style={legalStyles.updated}>Last updated: September 2026</Text>
      <LegalSection title="1. Introduction">
        Miora ("we", "our", or "us") is committed to protecting your personal financial information. This Privacy Policy explains how we collect, use, and safeguard your data.
      </LegalSection>
      <LegalSection title="2. Data We Collect">
        We collect only the information you explicitly provide:{'\n\n'}
        • <Text style={legalStyles.bold}>Account Information</Text>: Name, email address, and optional profile photo color.{'\n'}
        • <Text style={legalStyles.bold}>Financial Data</Text>: Transaction amounts, categories, merchants, and dates you log manually.{'\n'}
        • <Text style={legalStyles.bold}>Budget Configuration</Text>: Monthly income, savings targets, recurring expenses, savings goals, and debt records.{'\n'}
        • <Text style={legalStyles.bold}>Device Identifiers</Text>: Firebase Authentication UID used exclusively to isolate your data.
      </LegalSection>
      <LegalSection title="3. How We Use Your Data">
        Your data is used exclusively to provide Miora's core budgeting features. We do <Text style={legalStyles.bold}>not</Text> sell, rent, or share your financial data with any third party.
      </LegalSection>
      <LegalSection title="4. Data Storage & Security">
        All data is stored in Google Firebase Cloud Firestore, protected by server-side Security Rules that restrict access strictly to your authenticated account. Data is encrypted at rest and in transit using TLS.
      </LegalSection>
      <LegalSection title="5. Data Retention">
        Your data is retained as long as your account is active. Upon account deletion, all your data is permanently and irrecoverably deleted.
      </LegalSection>
      <LegalSection title="6. Your Rights">
        You have the right to access, correct, or delete all your data. You may delete your account at any time via Profile → Danger Zone.
      </LegalSection>
      <LegalSection title="7. Contact">
        For privacy-related inquiries, use Profile → Help & Support within the app.
      </LegalSection>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <Text style={legalStyles.updated}>Last updated: September 2026</Text>
      <LegalSection title="1. Acceptance of Terms">
        By creating an account and using Miora, you agree to be bound by these Terms and Conditions. If you do not agree, do not use the app.
      </LegalSection>
      <LegalSection title="2. Description of Service">
        Miora is a personal finance tracking tool. It does <Text style={legalStyles.bold}>not</Text> constitute financial, investment, tax, or legal advice.
      </LegalSection>
      <LegalSection title="3. User Accounts">
        You are responsible for maintaining the security of your account credentials and for all activity that occurs under your account.
      </LegalSection>
      <LegalSection title="4. Acceptable Use">
        You must not use Miora to store fraudulent or illegal financial records, attempt to gain unauthorized access, or reverse-engineer the application.
      </LegalSection>
      <LegalSection title="5. Financial Disclaimer">
        <Text style={legalStyles.bold}>Miora is not a bank or regulated financial services provider.</Text> Nothing in the app should be construed as financial advice. Always consult a qualified professional for financial decisions.
      </LegalSection>
      <LegalSection title="6. Intellectual Property">
        All content, design, and trademarks in Miora are the exclusive property of Tivro Inc. You are granted a limited, non-transferable license for personal, non-commercial use.
      </LegalSection>
      <LegalSection title="7. Limitation of Liability">
        To the maximum extent permitted by law, Tivro Inc. is not liable for any indirect or consequential damages arising from use of Miora.
      </LegalSection>
      <LegalSection title="8. Changes to Terms">
        We may update these Terms from time to time. Continued use of Miora after changes constitutes acceptance.
      </LegalSection>
    </>
  );
}

function LegalViewer({ view, onBack }: { view: LegalView; onBack: () => void }) {
  // Intercept Android hardware back — close this screen, don't exit the app
  const handleBack = useCallback(() => { onBack(); return true; }, [onBack]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  return (
    <SafeAreaView style={legalStyles.container} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" translucent={false} />
      <View style={legalStyles.header}>
        <Pressable
          onPress={onBack}
          style={legalStyles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ChevronLeft size={22} color="#007AFF" strokeWidth={2.4} />
          <Text style={legalStyles.backText}>Back</Text>
        </Pressable>
        <Text style={legalStyles.title} numberOfLines={1}>
          {view === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
        </Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView
        style={legalStyles.scroll}
        contentContainerStyle={legalStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {view === 'privacy' ? <PrivacyContent /> : <TermsContent />}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// Main AuthScreen
// ─────────────────────────────────────────────────────────────
export function AuthScreen({}: AuthScreenProps) {
  const { signIn, signUp, signInWithGoogle, signInWithGithub } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [githubSubmitting, setGithubSubmitting] = useState(false);

  // Legal acceptance state
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [legalView, setLegalView] = useState<LegalView | null>(null);

  // If a legal screen is open, show it full-screen
  if (legalView) {
    return <LegalViewer view={legalView} onBack={() => setLegalView(null)} />;
  }

  async function handleSubmit() {
    setError(null);

    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Please enter your name');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (mode === 'signup' && !termsAccepted) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue');
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password, displayName.trim());

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
    }
  }

  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

  const isGoogleConfigured = Boolean(
    (Platform.OS === 'android' && googleAndroidClientId) ||
    (Platform.OS === 'ios' && googleIosClientId) ||
    (Platform.OS === 'web' && googleWebClientId) ||
    (googleAndroidClientId || googleWebClientId)
  );

  // Fallback placeholder IDs prevent expo-auth-session's invariantClientId from throwing
  // on startup when client IDs are not yet configured in environment variables.
  const [googleRequest, googleResponse, promptAsync] = GoogleAuthSession?.useIdTokenAuthRequest
    ? GoogleAuthSession.useIdTokenAuthRequest({
        clientId: googleWebClientId || 'unconfigured-google-web-client-id',
        androidClientId: googleAndroidClientId || 'unconfigured-google-android-client-id',
        iosClientId: googleIosClientId || 'unconfigured-google-ios-client-id',
      })
    : [null, null, null];

  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const idToken =
        googleResponse.params?.id_token ||
        (googleResponse as any).authentication?.idToken;
      const code = googleResponse.params?.code;

      if (idToken) {
        setGoogleSubmitting(true);
        signInWithGoogle(idToken).then((result) => {
          if (result.error) {
            setError(result.error);
          }
          setGoogleSubmitting(false);
        });
      } else if (code) {
        setGoogleSubmitting(true);
        const clientId =
          Platform.OS === 'android'
            ? googleAndroidClientId
            : (googleWebClientId || googleAndroidClientId);

        const bodyParams: Record<string, string> = {
          client_id: clientId || '',
          code,
          grant_type: 'authorization_code',
          redirect_uri: googleRequest?.redirectUri || 'com.miora.app:/oauthredirect',
        };
        if (googleRequest?.codeVerifier) {
          bodyParams.code_verifier = googleRequest.codeVerifier;
        }

        fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(bodyParams).toString(),
        })
          .then((res) => res.json())
          .then((tokenData) => {
            if (tokenData.error) {
              throw new Error(tokenData.error_description || tokenData.error);
            }
            return signInWithGoogle(tokenData.id_token, tokenData.access_token);
          })
          .then((result) => {
            if (result?.error) {
              setError(result.error);
            }
          })
          .catch((err) => {
            setError(err.message || 'Google Auth code exchange failed');
          })
          .finally(() => {
            setGoogleSubmitting(false);
          });
      } else {
        setGoogleSubmitting(false);
      }
    } else if (
      googleResponse?.type === 'error' ||
      googleResponse?.type === 'dismiss' ||
      googleResponse?.type === 'cancel'
    ) {
      if (googleResponse.type === 'error') {
        setError((googleResponse.error as any)?.message || 'Google Auth failed');
      }
      setGoogleSubmitting(false);
    }
  }, [googleResponse, googleRequest]);

  async function handleGoogleAuth() {
    if (mode === 'signup' && !termsAccepted) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue');
      return;
    }
    setError(null);

    if (Platform.OS === 'android' && !googleAndroidClientId) {
      setError(
        'Google Sign-In on Android requires an Android OAuth Client ID. Please set EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID in your environment.'
      );
      return;
    }

    if (!isGoogleConfigured) {
      setError('Google Sign-In is not configured. Please define EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID or EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in your environment.');
      return;
    }

    setGoogleSubmitting(true);

    if (googleRequest && promptAsync) {
      try {
        const res = await promptAsync();
        if (res?.type !== 'success') {
          setGoogleSubmitting(false);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to start Google sign-in');
        setGoogleSubmitting(false);
      }
    } else {
      const result = await signInWithGoogle();
      if (result.error) {
        setError(result.error);
        setGoogleSubmitting(false);
      }
    }
  }

  const githubClientId = process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID;
  const githubClientSecret = process.env.EXPO_PUBLIC_GITHUB_CLIENT_SECRET;
  const isGithubConfigured = Boolean(githubClientId);

  const githubRedirectUri =
    process.env.EXPO_PUBLIC_GITHUB_REDIRECT_URI ||
    (AuthSession?.makeRedirectUri
      ? AuthSession.makeRedirectUri({ scheme: 'miora', path: 'callback' })
      : 'miora://callback');

  const [githubRequest, githubResponse, promptGithubAsync] = AuthSession?.useAuthRequest
    ? AuthSession.useAuthRequest(
        {
          clientId: githubClientId || 'unconfigured-github-client-id',
          clientSecret: githubClientSecret || '',
          scopes: ['user:email'],
          redirectUri: githubRedirectUri,
        },
        githubDiscovery
      )
    : [null, null, null];

  useEffect(() => {
    if (githubResponse?.type === 'success') {
      const { access_token, code } = (githubResponse.params as any) || {};

      if (access_token) {
        setGithubSubmitting(true);
        signInWithGithub(access_token).then((result) => {
          if (result.error) {
            setError(result.error);
          }
          setGithubSubmitting(false);
        });
      } else if (code) {
        setGithubSubmitting(true);
        fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            client_id: githubClientId,
            client_secret: githubClientSecret,
            code,
            redirect_uri: githubRedirectUri,
          }),
        })
          .then((res) => res.json())
          .then((tokenData) => {
            if (tokenData.error) {
              throw new Error(tokenData.error_description || tokenData.error);
            }
            if (!tokenData.access_token) {
              throw new Error('No access token received from GitHub');
            }
            return signInWithGithub(tokenData.access_token);
          })
          .then((result) => {
            if (result?.error) {
              setError(result.error);
            }
          })
          .catch((err) => {
            setError(err.message || 'GitHub Authentication failed');
          })
          .finally(() => {
            setGithubSubmitting(false);
          });
      } else {
        setGithubSubmitting(false);
      }
    } else if (
      githubResponse?.type === 'error' ||
      githubResponse?.type === 'dismiss' ||
      githubResponse?.type === 'cancel'
    ) {
      if (githubResponse.type === 'error') {
        setError((githubResponse.error as any)?.message || 'GitHub Auth failed');
      }
      setGithubSubmitting(false);
    }
  }, [githubResponse]);

  async function handleGithubAuth() {
    if (mode === 'signup' && !termsAccepted) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue');
      return;
    }
    setError(null);

    if (!isGithubConfigured) {
      setError('GitHub Sign-In is not configured. Please define EXPO_PUBLIC_GITHUB_CLIENT_ID in your environment.');
      return;
    }

    setGithubSubmitting(true);

    if (githubRequest && promptGithubAsync) {
      try {
        if (__DEV__) {
          console.log('[GitHub OAuth] Sending redirect_uri:', githubRequest.redirectUri);
        }
        const res = await promptGithubAsync();
        if (res?.type !== 'success') {
          setGithubSubmitting(false);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to start GitHub sign-in');
        setGithubSubmitting(false);
      }
    } else {
      const result = await signInWithGithub();
      if (result.error) {
        setError(result.error);
        setGithubSubmitting(false);
      }
    }
  }

  function switchMode() {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError(null);
    setTermsAccepted(false);
  }

  return (
    <View style={styles.flex}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" translucent={false} />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* ── Logo ── */}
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

          {/* ── Form Card ── */}
          <View style={styles.formCard}>
            <View style={styles.form}>

              {/* Google button */}
              <Button
                variant="outline"
                fullWidth
                size="lg"
                onPress={handleGoogleAuth}
                loading={googleSubmitting}
                disabled={submitting || googleSubmitting || githubSubmitting}
                style={styles.socialBtn}
              >
                <View style={styles.googleBtnContent}>
                  <GoogleIcon size={20} />
                  <Text style={styles.googleBtnText}>
                    {mode === 'signin' ? 'Log in with Google' : 'Sign up with Google'}
                  </Text>
                </View>
              </Button>

              {/* GitHub button */}
              <Button
                variant="outline"
                fullWidth
                size="lg"
                onPress={handleGithubAuth}
                loading={githubSubmitting}
                disabled={submitting || googleSubmitting || githubSubmitting}
                style={styles.socialBtn}
              >
                <View style={styles.googleBtnContent}>
                  <GithubIcon size={20} />
                  <Text style={styles.googleBtnText}>
                    {mode === 'signin' ? 'Log in with GitHub' : 'Sign up with GitHub'}
                  </Text>
                </View>
              </Button>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with email</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Name — signup only */}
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
                  <Pressable
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {showPassword
                      ? <EyeOff size={18} color="#8E8E93" />
                      : <Eye size={18} color="#8E8E93" />}
                  </Pressable>
                }
              />

              {/* ── Terms & Privacy acceptance (signup only) ── */}
              {mode === 'signup' ? (
                <Pressable
                  onPress={() => setTermsAccepted(!termsAccepted)}
                  style={styles.termsRow}
                  hitSlop={{ top: 4, bottom: 4 }}
                >
                  {termsAccepted
                    ? <CheckSquare size={20} color="#007AFF" strokeWidth={2} />
                    : <Square size={20} color="#8E8E93" strokeWidth={1.8} />}
                  <Text style={styles.termsText}>
                    I agree to the{' '}
                    <Text
                      style={styles.termsLink}
                      onPress={(e) => { e.stopPropagation?.(); setLegalView('terms'); }}
                    >
                      Terms & Conditions
                    </Text>
                    {' '}and{' '}
                    <Text
                      style={styles.termsLink}
                      onPress={(e) => { e.stopPropagation?.(); setLegalView('privacy'); }}
                    >
                      Privacy Policy
                    </Text>
                  </Text>
                </Pressable>
              ) : null}

              {/* Error */}
              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {/* Submit */}
              <Button
                onPress={handleSubmit}
                fullWidth
                size="lg"
                loading={submitting}
                disabled={
                  submitting ||
                  googleSubmitting ||
                  (mode === 'signup' && !termsAccepted)
                }
              >
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </Button>

              {/* Mode switch */}
              <Pressable onPress={switchMode} style={styles.switchBtn}>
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
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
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
  socialBtn: {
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
  // Terms acceptance row
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: '#3C3C43',
    lineHeight: 18,
  },
  termsLink: {
    color: '#007AFF',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  // Error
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

const legalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#F2F2F7',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 60,
  },
  backText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1C1E',
    flex: 1,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 4,
  },
  updated: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 16,
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  body: {
    fontSize: 14,
    color: '#3C3C43',
    lineHeight: 21,
  },
  bold: {
    fontWeight: '700',
    color: '#1C1C1E',
  },
});
