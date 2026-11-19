import { afterAll, beforeEach } from 'vitest';
import { z } from 'zod';
import { getFirebase } from './firebase.ts';

// Test helpers. They only work with the local emulators, so tests can't touch real data.

export function useFirestoreEmulator(): void {
  const { host, projectId } = emulator('FIRESTORE_EMULATOR_HOST');
  beforeEach(() =>
    clear(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`),
  );
  afterAll(() => getFirebase().db.terminate());
}

export function useAuthEmulator() {
  const { host, projectId } = emulator('FIREBASE_AUTH_EMULATOR_HOST');
  beforeEach(() => clear(`http://${host}/emulator/v1/projects/${projectId}/accounts`));

  const signIn = async (email: string, password: string): Promise<string> => {
    const url = `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    return signInResponseSchema.parse(await response.json()).idToken;
  };

  return { signIn };
}

const signInResponseSchema = z.object({ idToken: z.string() });

function emulator(variable: 'FIRESTORE_EMULATOR_HOST' | 'FIREBASE_AUTH_EMULATOR_HOST') {
  const host = process.env[variable];
  const projectId = process.env.GCLOUD_PROJECT;
  if (!host || !projectId) {
    throw new Error(`No emulator found (${variable} is not set). Run the tests with \`npm test\`.`);
  }
  return { host, projectId };
}

async function clear(url: string): Promise<void> {
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Could not clear ${url}: ${response.status}`);
}
