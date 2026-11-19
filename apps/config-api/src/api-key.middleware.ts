import { AppError } from '@codeway/server';
import { createMiddleware } from 'hono/factory';
import { createHash, timingSafeEqual } from 'node:crypto';

/** Checks keys in a way that takes the same time either way, so timing can't leak a key. */
export function requireApiKey(keys: readonly string[]) {
  const validDigests = keys.map(digest);
  return createMiddleware(async (c, next) => {
    const given = c.req.header('x-api-key');
    const givenDigest = given === undefined ? undefined : digest(given);
    if (!validDigests.some((valid) => givenDigest && timingSafeEqual(valid, givenDigest))) {
      throw new AppError('UNAUTHENTICATED', 'Send a valid API key in the x-api-key header');
    }
    await next();
  });
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
