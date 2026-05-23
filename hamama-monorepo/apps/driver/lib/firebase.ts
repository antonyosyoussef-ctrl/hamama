/**
 * Firebase client SDK initialization — Story 2.3 (Driver App)
 *
 * Identical to apps/customer/lib/firebase.ts — same Firebase project,
 * different app surface. Must be imported once at app startup in _layout.tsx
 * before any firebase/auth calls.
 *
 * All config values are EXPO_PUBLIC_ so they end up in the JS bundle
 * (Firebase API keys are safe to expose client-side — security is enforced
 * by Firebase Security Rules and Firebase Auth, not the API key).
 */
import { getApps, initializeApp } from 'firebase/app'

const firebaseConfig = {
  apiKey: process.env['EXPO_PUBLIC_FIREBASE_API_KEY'] ?? '',
  authDomain: process.env['EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'] ?? '',
  projectId: process.env['EXPO_PUBLIC_FIREBASE_PROJECT_ID'] ?? '',
  storageBucket: process.env['EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'] ?? '',
  messagingSenderId: process.env['EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'] ?? '',
  appId: process.env['EXPO_PUBLIC_FIREBASE_APP_ID'] ?? '',
}

// Guard against double-initialization (React strict mode / fast refresh)
if (getApps().length === 0) {
  initializeApp(firebaseConfig)
}
