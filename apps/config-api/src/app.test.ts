import { describe, expect, it } from 'vitest';
import { createConfigApp } from './app.ts';
import type { ConfigCache, ConfigResponse } from './config-cache.ts';

const defaults: ConfigResponse = { body: '{"latestVersion":"2.1"}', etag: '"defaults-etag"' };
const turkey: ConfigResponse = { body: '{"latestVersion":"2.2"}', etag: '"tr-etag"' };

/** A loaded cache with values of its own for TR only. */
const cache: ConfigCache = {
  ready: Promise.resolve(),
  get: (country) => (country === 'TR' ? turkey : defaults),
  stop: () => undefined,
};

const app = createConfigApp({ cache, apiKeys: ['current-key', 'previous-key'] });

const getConfig = (query: string, headers: Record<string, string> = {}) =>
  app.request(`/v1/config${query}`, { headers: { 'x-api-key': 'current-key', ...headers } });

describe('config API', () => {
  it.each([
    ['?country=TR', turkey],
    ['?country=tr', turkey],
    ['?country=US', defaults],
    ['?country=XX', defaults],
    ['', defaults],
  ])('GET /v1/config%s answers with the right config', async (query, expected) => {
    const response = await getConfig(query);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(expected.body);
    expect(response.headers.get('etag')).toBe(expected.etag);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toBe('private, max-age=60');
  });

  it.each([
    ['the same ETag', '"tr-etag"', 304],
    ['an outdated ETag', '"old"', 200],
  ])('answers an app that sends %s with %i', async (_case, ifNoneMatch, status) => {
    const response = await getConfig('?country=TR', { 'if-none-match': ifNoneMatch });

    expect(response.status).toBe(status);
    if (status === 304) expect(await response.text()).toBe('');
  });

  it.each([
    ['no API key', {}],
    ['a wrong API key', { 'x-api-key': 'guess' }],
  ])('refuses a request with %s (401)', async (_case, headers) => {
    const response = await app.request('/v1/config', { headers });
    expect(response.status).toBe(401);
  });

  it('sends no browser-only security headers: they would outweigh the config', async () => {
    const response = await getConfig('?country=TR');
    expect([...response.headers.keys()]).toEqual([
      'cache-control',
      'content-type',
      'etag',
      'x-content-type-options',
    ]);
  });

  it('accepts every configured key, so keys can be rotated', async () => {
    const response = await getConfig('', { 'x-api-key': 'previous-key' });
    expect(response.status).toBe(200);
  });

  it('answers the health check without an API key', async () => {
    expect((await app.request('/health')).status).toBe(200);
  });
});
