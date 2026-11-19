import { AppError } from '@codeway/server';
import { isAdmin } from '@codeway/shared';
import type { Auth, DecodedIdToken } from 'firebase-admin/auth';
import { createMiddleware } from 'hono/factory';
import { firebaseErrorCode } from './firebase-error.ts';

interface Admin {
  uid: string;
}

export interface AdminEnv {
  Variables: { admin: Admin };
}

/** Signed in isn't enough, the account must also be marked as an admin. */
export function requireAdmin(auth: Auth) {
  return createMiddleware<AdminEnv>(async (c, next) => {
    const token = tokenFrom(c.req.header('Authorization'));
    if (token === undefined) {
      throw new AppError(
        'UNAUTHENTICATED',
        'Sign in first: send your Firebase ID token in the Authorization header',
      );
    }
    const decoded = await verify(auth, token);
    if (!isAdmin(decoded)) {
      throw new AppError('FORBIDDEN', 'This account is not an admin');
    }
    c.set('admin', { uid: decoded.uid });
    await next();
  });
}

function tokenFrom(header: string | undefined): string | undefined {
  const token = header?.replace(/^Bearer\s+/i, '').trim();
  return token === '' ? undefined : token;
}

/** Also rejects accounts disabled since sign-in. Costs one extra check per request. */
async function verify(auth: Auth, token: string): Promise<DecodedIdToken> {
  try {
    return await auth.verifyIdToken(token, true);
  } catch (error) {
    const code = firebaseErrorCode(error);
    if (typeof code === 'string' && code.startsWith('auth/')) {
      throw new AppError(
        'UNAUTHENTICATED',
        'Your sign-in is invalid or has expired. Please sign in again.',
      );
    }
    throw error;
  }
}
