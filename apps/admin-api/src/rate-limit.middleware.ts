import { AppError } from '@codeway/server';
import { createMiddleware } from 'hono/factory';
import type { AdminEnv } from './auth.middleware.ts';

interface RateLimitOptions {
  limit: number;
  windowMs: number;
  /** Replaceable in tests. */
  now?: () => number;
}

/** Counts each admin's requests in the last minute. Kept in memory, so per server instance. */
export function rateLimitPerAdmin({ limit, windowMs, now = Date.now }: RateLimitOptions) {
  const recentRequests = new Map<string, number[]>();

  return createMiddleware<AdminEnv>(async (c, next) => {
    const { uid } = c.get('admin');
    const time = now();
    const recent = (recentRequests.get(uid) ?? []).filter((at) => at > time - windowMs);

    if (recent.length >= limit) {
      const oldest = recent[0] ?? time;
      const retryAfterSeconds = Math.ceil((oldest + windowMs - time) / 1_000);
      // Also sent in the error details, since browsers hide this header from the panel.
      c.header('Retry-After', String(retryAfterSeconds));
      throw new AppError(
        'RATE_LIMITED',
        `Too many requests. Try again in ${retryAfterSeconds} s.`,
        { retryAfterSeconds },
      );
    }

    recentRequests.set(uid, [...recent, time]);
    await next();
  });
}
