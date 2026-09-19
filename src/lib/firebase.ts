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
  // @ts-expect-error getReactNativePersistence is exported in the React Native build of firebase/auth
  getReactNativePersistence,
} from 'firebase/auth';
import { getFirestore, collection, doc } from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
};

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function getAuthPersistence() {
  if (Platform.OS === 'web') {
    return browserLocalPersistence;
  }
  try {
    // Require lazily so top-level module load does not throw if native AsyncStorage is null
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    if (AsyncStorage) {
      return getReactNativePersistence(AsyncStorage);
    }
  } catch (err) {
    console.warn('AsyncStorage native module is unavailable, falling back to in-memory persistence:', err);
  }
  return inMemoryPersistence;
}

let authInstance;
try {
  authInstance = initializeAuth(firebaseApp, {
    persistence: getAuthPersistence(),
  });
} catch {
  authInstance = getAuth(firebaseApp);
}

export const auth = authInstance;
export const db = getFirestore(firebaseApp);

/** Typed shorthand for the users/{uid} document reference */
export function userDoc(uid: string) {
  return doc(db, 'users', uid);
}

/** Typed shorthand for a subcollection under users/{uid} */
export function userCollection(uid: string, col: string) {
  return collection(db, 'users', uid, col);
}
