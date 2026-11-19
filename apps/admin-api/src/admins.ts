import { ADMIN_CLAIM } from '@codeway/shared';
import type { Auth, UserRecord } from 'firebase-admin/auth';
import { firebaseErrorCode } from './firebase-error.ts';

export async function ensureAdmin(
  auth: Auth,
  email: string,
  password: string,
): Promise<UserRecord> {
  const existing = await findUserByEmail(auth, email);
  const user = existing
    ? await auth.updateUser(existing.uid, { password })
    : await auth.createUser({ email, password, emailVerified: true });
  await auth.setCustomUserClaims(user.uid, { [ADMIN_CLAIM]: true });
  return user;
}

async function findUserByEmail(auth: Auth, email: string): Promise<UserRecord | undefined> {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (firebaseErrorCode(error) === 'auth/user-not-found') return undefined;
    throw error;
  }
}
