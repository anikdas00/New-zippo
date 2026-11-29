import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  signOut as firebaseSignOut
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  Firestore,
  doc,
  getDocFromServer
} from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import firebaseConfig from '../firebase-applet-config.json';
import { APP_SIGNING_SHA1_HINT, isGoogleCode10Error } from './utils/authErrorHints';

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with Offline Persistence & Proxy-Safe Long Polling
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      }),
      experimentalForceLongPolling: true
    },
    (firebaseConfig as any).firestoreDatabaseId
  );
} catch {
  try {
    firestoreInstance = initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true
      },
      (firebaseConfig as any).firestoreDatabaseId
    );
  } catch {
    firestoreInstance = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
  }
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Skill requirement: Firestore Error Handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test Connection on boot (Skill Requirement)
export async function testConnection(): Promise<boolean> {
  try {
    const probePromise = getDocFromServer(doc(db, 'test', 'connection'));
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('the client is offline (probe timed out)')), 3000)
    );
    await Promise.race([probePromise, timeoutPromise]);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore client operating in offline/cached mode.");
    }
    return false;
  }
}

// Cross-Platform Sign in with Google (Web, PWA & Capacitor Android)
export async function signInWithGoogleUniversal(): Promise<void> {
  // Check if running inside Android native Capacitor container
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

  if (isNative) {
    try {
      // In Android native WebView: Google blocks web popups/redirects.
      // Use @capacitor-firebase/authentication plugin
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');

      // Clear any stale session first to avoid cached token re-auth errors
      await FirebaseAuthentication.signOut().catch(() => {});

      let result;
      try {
        result = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true
        });
      } catch (firstErr: any) {
        console.warn("First signInWithGoogle attempt encounter:", firstErr);
        // Fallback: If Credential Manager fails with code 16 or re-auth, try legacy account picker
        result = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          useCredentialManager: false
        });
      }

      const idToken = result.credential?.idToken;
      if (!idToken) {
        throw new Error("No idToken returned from Android native Google Sign-In.");
      }

      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
      return;
    } catch (err: any) {
      console.error("Native Google sign-in failed:", err);
      const msg = String(err?.message || '');
      const rawCode = err?.code ? String(err.code) : undefined;
      if (isGoogleCode10Error(rawCode, msg)) {
        const codedErr: any = new Error(
          `SHA-1 mismatch in Firebase (code 10): Register signing SHA-1 ${APP_SIGNING_SHA1_HINT} in Firebase Console.`
        );
        codedErr.code = '10';
        throw codedErr;
      }
      if (msg.includes('UNIMPLEMENTED')) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (fallbackErr) {
          console.warn("Fallback sign-in attempt failed:", fallbackErr);
        }
        throw new Error(`Plugin not registered in old build [code: UNIMPLEMENTED]. Please install the latest APK built by GitHub Actions.`);
      }
      if (/\b16\b/.test(msg) && (msg.toLowerCase().includes('reauth') || msg.toLowerCase().includes('cancelled') || msg.toLowerCase().includes('canceled'))) {
        throw new Error(`Google Sign-In failed [code 16: Account reauth failed]. Please ensure the APK's SHA-1 fingerprint (${APP_SIGNING_SHA1_HINT}) is added to your Firebase project under Android app settings.`);
      }
      throw new Error(`Android Google Sign-In failed: ${err.message || 'Please check Google Play services.'}`);
    }
  }

  // Browser and Installed PWA: Try popup first, fall back to redirect if popup is blocked
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err: any) {
    console.warn("Popup sign-in encounter:", err);
    if (
      err.code === 'auth/popup-blocked' ||
      err.code === 'auth/popup-closed-by-user' ||
      err.code === 'auth/cancelled-popup-request'
    ) {
      // Fallback to redirect
      await signInWithRedirect(auth, googleProvider);
    } else {
      throw err;
    }
  }
}

export async function signOutUser(): Promise<void> {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      await FirebaseAuthentication.signOut().catch(() => {});
    } catch {}
  }
  await firebaseSignOut(auth);
}
