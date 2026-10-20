import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut, 
  updateProfile as updateAuthProfile,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  browserPopupRedirectResolver,
  type User 
} from 'firebase/auth';
import { getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, userDoc } from '@/lib/firebase';
import type { Profile } from '@/types';

// Safely lazy-load expo-web-browser to avoid EventEmitter crash on builds missing native module
let WebBrowser: typeof import('expo-web-browser') | null = null;
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

try {
  WebBrowser = require('expo-web-browser');
  if (WebBrowser && typeof WebBrowser.maybeCompleteAuthSession === 'function') {
    WebBrowser.maybeCompleteAuthSession();
  }
} catch (err) {
  if (isDev) {
    console.warn('Expo WebBrowser native module not linked in this binary build:', err);
  }
  WebBrowser = null;
}

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>;
  signInWithGoogle: (idToken?: string, accessToken?: string) => Promise<{ error: string | null }>;
  signInWithGithub: (accessToken?: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(uid: string) {
    try {
      const snap = await getDoc(userDoc(uid));
      if (snap.exists()) {
        setProfile({ uid, ...(snap.data() as Omit<Profile, 'uid'>) });
      } else {
        setProfile(null);
      }
    } catch (err: any) {
      if (isDev) {
        console.error('Failed to load profile:', err);
      } else {
        console.error('Failed to load profile. Code:', err?.code || 'unknown');
      }
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: User | null) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadProfile(firebaseUser.uid);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  async function signIn(email: string, password: string) {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return { error: null };
    } catch (err: any) {
      return { error: err.message ?? 'Sign in failed' };
    }
  }

  async function signUp(email: string, password: string, displayName: string) {
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const newUser = credential.user;

      if (newUser) {
        // Update Firebase Auth display name
        await updateAuthProfile(newUser, { displayName });

        // Create Firestore profile document
        const now = new Date().toISOString();
        await setDoc(userDoc(newUser.uid), {
          display_name: displayName,
          email,
          photo_url: null,
          currency: 'USD',
          monthly_amount: 0,
          savings_amount: 0,
          emergency_target: 0,
          emergency_current: 0,
          emergency_monthly: 0,
          onboarding_completed: false,
          created_at: now,
          updated_at: now,
        });
      }

      return { error: null };
    } catch (err: any) {
      return { error: err.message ?? 'Sign up failed' };
    }
  }

  async function signInWithGoogle(idToken?: string, accessToken?: string) {
    try {
      let googleUser: User | null = null;

      if (idToken || accessToken) {
        const credential = GoogleAuthProvider.credential(idToken || null, accessToken || null);
        const result = await signInWithCredential(auth, credential);
        googleUser = result.user;
      } else {
        const provider = new GoogleAuthProvider();
        provider.addScope('profile');
        provider.addScope('email');

        if (Platform.OS === 'web') {
          const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
          googleUser = result.user;
        } else {
          try {
            const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
            googleUser = result.user;
          } catch (popupErr: any) {
            if (
              popupErr.code === 'auth/operation-not-supported-in-this-environment' ||
              popupErr.code === 'auth/popup-blocked' ||
              popupErr.code === 'auth/popup-closed-by-user' ||
              popupErr.code === 'auth/argument-error'
            ) {
              await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
              return { error: null };
            }
            throw popupErr;
          }
        }
      }

      if (googleUser) {
        // Ensure user Firestore profile exists
        const userRef = userDoc(googleUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const now = new Date().toISOString();
          const displayName = googleUser.displayName || googleUser.email?.split('@')[0] || 'User';
          await setDoc(userRef, {
            display_name: displayName,
            email: googleUser.email || '',
            photo_url: googleUser.photoURL || null,
            currency: 'USD',
            monthly_amount: 0,
            savings_amount: 0,
            emergency_target: 0,
            emergency_current: 0,
            emergency_monthly: 0,
            onboarding_completed: false,
            created_at: now,
            updated_at: now,
          });
        }
      }

      return { error: null };
    } catch (err: any) {
      if (isDev) {
        console.error('Google Sign-In Error:', err);
      } else {
        console.error('Google Sign-In Error code:', err?.code || 'auth_error');
      }
      return { error: err.message ?? 'Google Sign-In failed' };
    }
  }

  async function signInWithGithub(accessToken?: string) {
    try {
      let githubUser: User | null = null;

      if (accessToken) {
        const credential = GithubAuthProvider.credential(accessToken);
        const result = await signInWithCredential(auth, credential);
        githubUser = result.user;
      } else {
        const provider = new GithubAuthProvider();
        provider.addScope('user:email');

        if (Platform.OS === 'web') {
          const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
          githubUser = result.user;
        } else {
          try {
            const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
            githubUser = result.user;
          } catch (popupErr: any) {
            if (
              popupErr.code === 'auth/operation-not-supported-in-this-environment' ||
              popupErr.code === 'auth/popup-blocked' ||
              popupErr.code === 'auth/popup-closed-by-user' ||
              popupErr.code === 'auth/argument-error'
            ) {
              await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
              return { error: null };
            }
            throw popupErr;
          }
        }
      }

      if (githubUser) {
        // Ensure user Firestore profile exists
        const userRef = userDoc(githubUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const now = new Date().toISOString();
          const displayName = githubUser.displayName || githubUser.email?.split('@')[0] || 'User';
          await setDoc(userRef, {
            display_name: displayName,
            email: githubUser.email || '',
            photo_url: githubUser.photoURL || null,
            currency: 'USD',
            monthly_amount: 0,
            savings_amount: 0,
            emergency_target: 0,
            emergency_current: 0,
            emergency_monthly: 0,
            onboarding_completed: false,
            created_at: now,
            updated_at: now,
          });
        }
      }

      return { error: null };
    } catch (err: any) {
      if (isDev) {
        console.error('GitHub Sign-In Error:', err);
      } else {
        console.error('GitHub Sign-In Error code:', err?.code || 'auth_error');
      }
      return { error: err.message ?? 'GitHub Sign-In failed' };
    }
  }

  async function signOut() {
    await firebaseSignOut(auth);
    setProfile(null);
  }

  async function refreshProfile() {
    if (user) await loadProfile(user.uid);
  }

  async function updateProfile(updates: Partial<Profile>) {
    if (!user) return;
    const payload = { ...updates, updated_at: new Date().toISOString() };
    delete (payload as any).uid;
    await updateDoc(userDoc(user.uid), payload as any);
    setProfile((prev) => (prev ? { ...prev, ...updates } : null));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signIn,
        signUp,
        signInWithGoogle,
        signInWithGithub,
        signOut,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
