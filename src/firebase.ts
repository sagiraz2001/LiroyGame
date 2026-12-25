import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
    'AIzaSyDxIc3eDdIXcVhcmdD_IVRgVV8SqGnEE4Q',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    'leroygame-6fde0.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    'leroygame-6fde0',
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    'leroygame-6fde0.firebasestorage.app',
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
    '529499414154',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ||
    '1:529499414154:web:a72843b18b350cdac3d773',
  measurementId:
    (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined) ||
    'G-B29JJG2L27',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

export const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
}
export const googleProvider: GoogleAuthProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db: Firestore = getFirestore(app);

let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

/**
 * Safely initializes Firebase Analytics only in supported browser contexts
 * and skips localhost/127.0.0.1 to avoid polluting production metrics or
 * triggering blocked gtag script errors during local development/QA.
 */
export function initAnalytics(): Promise<Analytics | null> {
  if (analyticsInstance) {
    return Promise.resolve(analyticsInstance);
  }
  if (analyticsInitPromise) {
    return analyticsInitPromise;
  }
  if (typeof window === 'undefined' || !firebaseConfig.measurementId) {
    return Promise.resolve(null);
  }
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return Promise.resolve(null);
  }

  analyticsInitPromise = isSupported()
    .then((supported) => {
      if (!supported) return null;
      analyticsInstance = getAnalytics(app);
      return analyticsInstance;
    })
    .catch(() => null);

  return analyticsInitPromise;
}

export function getAnalyticsInstance(): Analytics | null {
  return analyticsInstance;
}
