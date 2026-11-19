import { getFirebase } from '@codeway/server';
import { useAuthEmulator, useFirestoreEmulator } from '@codeway/server/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ensureAdmin } from './admins.ts';
import { createAdminApp } from './app.ts';
import { createParameterRepository } from './parameters/parameter.repository.ts';
import { createSuggestionService } from './suggestions/suggestion.service.ts';

const PANEL = 'http://localhost:5173';

describe('admin API', () => {
  useFirestoreEmulator();
  const { signIn } = useAuthEmulator();
  const { auth, db } = getFirebase();
  const parameters = createParameterRepository(db);
  /** A fake AI: it suggests "<default> (<country>)" for every country it is asked about. */
  const model = {
    suggest: ({
      countries,
      defaultValue,
    }: {
      countries: readonly string[];
      defaultValue: unknown;
    }) =>
      Promise.resolve(
        countries.map((country) => ({ country, value: `${String(defaultValue)} (${country})` })),
      ),
  };
  const app = createAdminApp({
    auth,
    parameters,
    suggestions: createSuggestionService({ parameters, model }),
    aiRequestsPerMinute: 2,
    corsOrigins: [PANEL],
  });

  let token: string;
  let adminUid: string;
  beforeEach(async () => {
    adminUid = (await ensureAdmin(auth, 'admin@example.com', 'password123')).uid;
    token = await signIn('admin@example.com', 'password123');
  });

  /** Calls the API as the signed-in admin, like the panel will. */
  const call = (method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  const latestVersion = {
    key: 'latestVersion',
    type: 'string',
    value: '2.1',
    countryValues: { TR: '2.2' },
  };

  it('creates, lists, updates and deletes a parameter', async () => {
    const created = await call('POST', '/v1/parameters', latestVersion);
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ version: 1, updatedBy: adminUid });

    expect(await (await call('GET', '/v1/parameters')).json()).toMatchObject([latestVersion]);

    const edit = { type: 'string', value: '2.2', countryValues: {}, version: 1 };
    const updated = await call('PUT', '/v1/parameters/latestVersion', edit);
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({ value: '2.2', version: 2 });

    expect((await call('DELETE', '/v1/parameters/latestVersion?version=2')).status).toBe(204);
    expect(await (await call('GET', '/v1/parameters')).json()).toEqual([]);
  });

  it('reads one parameter, or answers 404 when there is none', async () => {
    await call('POST', '/v1/parameters', latestVersion);
    const found = await call('GET', '/v1/parameters/latestVersion');
    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({ ...latestVersion, version: 1 });

    const missing = await call('GET', '/v1/parameters/nothingHere');
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('explains what is wrong with an invalid request (400)', async () => {
    const response = await call('POST', '/v1/parameters', {
      key: '2fast',
      type: 'number',
      value: 'five',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: {
        code: 'VALIDATION_FAILED',
        details: [{ path: 'key' }, { path: 'value' }],
      },
    });
  });

  it('needs the version to delete a parameter (400)', async () => {
    await call('POST', '/v1/parameters', latestVersion);
    expect((await call('DELETE', '/v1/parameters/latestVersion')).status).toBe(400);
  });

  it('needs an admin token (401)', async () => {
    expect((await app.request('/v1/parameters')).status).toBe(401);
  });

  it.each([
    [PANEL, PANEL],
    ['https://evil.example.com', null],
  ])('answers the browser preflight from %s with allow-origin %s', async (origin, allowed) => {
    const response = await app.request('/v1/parameters', {
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'PUT' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBe(allowed);
  });

  describe('POST /v1/parameters/:key/suggestions', () => {
    /** Asks for suggestions from the default value and description in the edit window. */
    const suggest = (
      body: object = { value: '2.1', description: '', countries: ['DE', 'FR'] },
      key = 'latestVersion',
    ) => call('POST', `/v1/parameters/${key}/suggestions`, body);

    it('suggests values for the countries the admin chose, never cached', async () => {
      await call('POST', '/v1/parameters', latestVersion);
      const response = await suggest();

      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.json()).toEqual({
        suggestions: { DE: '2.1 (DE)', FR: '2.1 (FR)' },
      });
    });

    it.each([
      ['no countries', { value: '2.1', countries: [] }, 'latestVersion', 400],
      ['an unknown parameter', { value: '2.1', countries: ['DE'] }, 'missing', 404],
    ])('refuses %s', async (_case, body, key, status) => {
      await call('POST', '/v1/parameters', latestVersion);
      expect((await suggest(body, key)).status).toBe(status);
    });

    it('allows each admin 2 requests a minute here (429 after), not counting malformed ones', async () => {
      await call('POST', '/v1/parameters', latestVersion);

      expect((await suggest({ value: '2.1', countries: ['UK'] })).status).toBe(400);
      expect((await suggest()).status).toBe(200);
      expect((await suggest()).status).toBe(200);
      const limited = await suggest();
      expect(limited.status).toBe(429);
      expect(await limited.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
    });
  });
});
