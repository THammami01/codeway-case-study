import { isAdmin } from '@codeway/shared';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  signOut as firebaseSignOut,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  type User,
} from 'firebase/auth';
import { shallowRef } from 'vue';

const emulatorHost = import.meta.env.FIREBASE_AUTH_EMULATOR_HOST;

const auth = getAuth(
  initializeApp({
    // The emulator accepts any API key. A deployed panel uses the Firebase project's web API key.
    apiKey: emulatorHost ? 'emulator' : import.meta.env.VITE_FIREBASE_API_KEY,
  }),
);
if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });

export const currentUser = shallowRef<User | null>(null);

/** Waits until Firebase knows if you're signed in, so the right page shows first. */
export const authReady = new Promise<void>((resolve) => {
  onAuthStateChanged(auth, (user) => {
    currentUser.value = user;
    resolve();
  });
});

export class NotAdminError extends Error {}

export async function signIn(email: string, password: string): Promise<void> {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  const { claims } = await user.getIdTokenResult();
  if (!isAdmin(claims)) {
    await signOut();
    throw new NotAdminError();
  }
}

export function signOut(): Promise<void> {
  return firebaseSignOut(auth);
}

export function idToken(): Promise<string> {
  if (!currentUser.value) throw new Error('Not signed in');
  return currentUser.value.getIdToken();
}
