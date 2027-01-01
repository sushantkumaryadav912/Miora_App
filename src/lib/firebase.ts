/**
 * Firebase client for Miora — JS SDK v10/v11/v12
 *
 * Uses JS Firebase SDK (`firebase`) with React Native AsyncStorage persistence.
 * Compatible with Expo Go, Expo Web, EAS Build, iOS, and Android.
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  browserLocalPersistence,
  inMemoryPersistence,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';

const getEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return process.env[key]!;
  }
  const metaEnv = import.meta !== undefined ? import.meta.env : undefined;
  if (metaEnv?.[key]) {
    return metaEnv[key] as string;
  }
  return '';
};

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || getEnv('EXPO_PUBLIC_FIREBASE_API_KEY'),
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || getEnv('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || getEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || getEnv('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || getEnv('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || getEnv('EXPO_PUBLIC_FIREBASE_APP_ID'),
};

/**
 * Startup Validation Guard
 * Validates that required Firebase configuration fields are present before initialization.
 * Prevents a silent, misconfigured client from running without valid Auth or Firestore connections.
 */
function validateFirebaseConfig(config: typeof firebaseConfig): void {
  const missing: string[] = [];
  if (!config.apiKey) missing.push('EXPO_PUBLIC_FIREBASE_API_KEY');
  if (!config.projectId) missing.push('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  if (!config.appId) missing.push('EXPO_PUBLIC_FIREBASE_APP_ID');

  if (missing.length > 0) {
    throw new Error(
      `[Firebase Initialization Error]: Missing required Firebase configuration environment variable(s): ${missing.join(', ')}. ` +
      `Ensure these variables are defined in your .env file or build environment.`
    );
  }
}

if (getApps().length === 0) {
  validateFirebaseConfig(firebaseConfig);
}

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function getAuthPersistence() {
  if (Platform.OS === 'web') {
    return browserLocalPersistence;
  }
  try {
    // Require lazily so top-level module load does not throw on web builds
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const { getReactNativePersistence } = require('firebase/auth');
    if (AsyncStorage && typeof getReactNativePersistence === 'function') {
      return getReactNativePersistence(AsyncStorage);
    }
  } catch (err) {
    console.warn('AsyncStorage native module is unavailable, falling back to in-memory persistence:', err);
  }
  return inMemoryPersistence;
}

let authInstance;
try {
  const { browserPopupRedirectResolver } = require('firebase/auth');
  const authConfig: Record<string, any> = {
    persistence: getAuthPersistence(),
  };
  if (Platform.OS === 'web' && browserPopupRedirectResolver) {
    authConfig.popupRedirectResolver = browserPopupRedirectResolver;
  }
  authInstance = initializeAuth(firebaseApp, authConfig);
} catch {
  authInstance = getAuth(firebaseApp);
}

export const auth = authInstance;

// Enable durable IndexedDB offline cache + cross-tab sync on web.
// On React Native (Expo Go / JS SDK), Firestore uses in-memory cache only.
function initDb() {
  if (Platform.OS === 'web') {
    try {
      return initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      return getFirestore(firebaseApp);
    }
  }
  return getFirestore(firebaseApp);
}

export const db = initDb();
export const storage = getStorage(firebaseApp);

/** Typed shorthand for the users/{uid} document reference */
export function userDoc(uid: string) {
  return doc(db, 'users', uid);
}

/** Typed shorthand for a subcollection under users/{uid} */
export function userCollection(uid: string, col: string) {
  return collection(db, 'users', uid, col);
}
