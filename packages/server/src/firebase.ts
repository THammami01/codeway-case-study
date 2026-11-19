import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface FirebaseServices {
  readonly db: Firestore;
  readonly auth: Auth;
}

/** Configured by the environment. Emulator hosts locally, the service account on Cloud Run. */
export function getFirebase(): FirebaseServices {
  const app = getApps().length > 0 ? getApp() : initializeApp();
  return { db: getFirestore(app), auth: getAuth(app) };
}
