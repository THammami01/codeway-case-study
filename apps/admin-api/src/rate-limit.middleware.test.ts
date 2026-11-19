import { createApp } from '@codeway/server';
import { apiErrorSchema } from '@codeway/shared';
import { createMiddleware } from 'hono/factory';
import { describe, expect, it } from 'vitest';
import type { AdminEnv } from './auth.middleware.ts';
import { rateLimitPerAdmin } from './rate-limit.middleware.ts';

/** A route limited to 2 requests per minute per admin, with a clock the test controls. */
function limitedRoute() {
  let time = 0;
  // Stands in for requireAdmin: the admin's uid comes from a test header.
  const signedIn = createMiddleware<AdminEnv>(async (c, next) => {
    c.set('admin', { uid: c.req.header('x-uid') ?? 'admin-1' });
    await next();
  });
  const app = createApp<AdminEnv>();
  app.get(
    '/ai',
    signedIn,
    rateLimitPerAdmin({ limit: 2, windowMs: 60_000, now: () => time }),
    (c) => c.text('ok'),
  );
  return {
    ask: (uid = 'admin-1') => app.request('/ai', { headers: { 'x-uid': uid } }),
    wait: (ms: number) => {
      time += ms;
    },
  };
}

describe('rateLimitPerAdmin', () => {
  it('allows the limit, then answers 429 saying when to try again', async () => {
    const { ask } = limitedRoute();
    expect((await ask()).status).toBe(200);
    expect((await ask()).status).toBe(200);

    const limited = await ask();
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('60');
    expect(apiErrorSchema.parse(await limited.json()).error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { retryAfterSeconds: 60 },
    });
  });

  it('counts each admin separately', async () => {
    const { ask } = limitedRoute();
    await ask('admin-1');
    await ask('admin-1');

    expect((await ask('admin-2')).status).toBe(200);
  });

  it('allows requests again once the window has passed', async () => {
    const { ask, wait } = limitedRoute();
    await ask();
    await ask();
    wait(60_001);

    expect((await ask()).status).toBe(200);
  });
});
