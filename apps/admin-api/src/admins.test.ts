import { getFirebase } from '@codeway/server';
import { useAuthEmulator } from '@codeway/server/testing';
import { describe, expect, it } from 'vitest';
import { ensureAdmin } from './admins.ts';

describe('ensureAdmin', () => {
  const { signIn } = useAuthEmulator();
  const { auth } = getFirebase();

  it('turns an existing account into an admin and updates its password', async () => {
    const existing = await auth.createUser({ email: 'admin@example.com', password: 'old-one' });
    const user = await ensureAdmin(auth, 'admin@example.com', 'new-password');

    expect(user.uid).toBe(existing.uid);
    expect((await auth.getUser(user.uid)).customClaims).toEqual({ admin: true });
    await expect(signIn('admin@example.com', 'new-password')).resolves.toBeTypeOf('string');
  });
});
