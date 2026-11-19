import { createApp, getFirebase } from '@codeway/server';
import { useAuthEmulator } from '@codeway/server/testing';
import { describe, expect, it } from 'vitest';
import { ensureAdmin } from './admins.ts';
import { requireAdmin, type AdminEnv } from './auth.middleware.ts';

describe('requireAdmin', () => {
  const { signIn } = useAuthEmulator();
  const { auth } = getFirebase();

  const app = createApp<AdminEnv>();
  app.get('/whoami', requireAdmin(auth), (c) => c.json(c.get('admin')));

  const whoami = (authorization?: string) =>
    app.request('/whoami', authorization === undefined ? {} : { headers: { authorization } });

  /** Creates an account (an admin or not), signs it in and returns its ID token. */
  const tokenFor = async (email: string, { admin }: { admin: boolean }) => {
    if (admin) await ensureAdmin(auth, email, 'password123');
    else await auth.createUser({ email, password: 'password123' });
    return signIn(email, 'password123');
  };

  it.each([
    ['no Authorization header', undefined],
    ['an empty Bearer token', 'Bearer '],
    ['something that is not a token', 'Bearer not-a-real-token'],
  ])('rejects a request with %s (401)', async (_case, authorization) => {
    expect((await whoami(authorization)).status).toBe(401);
  });

  it('rejects a signed-in user who is not an admin (403)', async () => {
    const token = await tokenFor('user@example.com', { admin: false });
    expect((await whoami(`Bearer ${token}`)).status).toBe(403);
  });

  it('lets an admin through and tells the route who it is', async () => {
    const token = await tokenFor('admin@example.com', { admin: true });
    const response = await whoami(`Bearer ${token}`);

    const { uid } = await auth.getUserByEmail('admin@example.com');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ uid });
  });

  it('also accepts the bare token, without "Bearer"', async () => {
    const token = await tokenFor('admin@example.com', { admin: true });
    expect((await whoami(token)).status).toBe(200);
  });

  it('rejects an admin whose account was disabled after signing in (401)', async () => {
    const token = await tokenFor('admin@example.com', { admin: true });
    const { uid } = await auth.getUserByEmail('admin@example.com');
    await auth.updateUser(uid, { disabled: true });

    expect((await whoami(`Bearer ${token}`)).status).toBe(401);
  });
});
