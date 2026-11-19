import { normalizeCountry } from '@codeway/shared';
import { Hono } from 'hono';
import type { ConfigCache } from './config-cache.ts';

export function configRoutes(cache: ConfigCache) {
  return new Hono().get('/', (c) => {
    const { body, etag } = cache.get(normalizeCountry(c.req.query('country')));
    c.header('ETag', etag);
    c.header('Cache-Control', 'private, max-age=60');
    if (c.req.header('If-None-Match') === etag) return c.body(null, 304);
    return c.body(body, 200, { 'Content-Type': 'application/json; charset=utf-8' });
  });
}
