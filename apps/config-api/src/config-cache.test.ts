import type { CreateParameterInput } from '@codeway/shared';
import { getFirebase, parametersCollection } from '@codeway/server';
import { useFirestoreEmulator } from '@codeway/server/testing';
import { FieldValue, Query } from 'firebase-admin/firestore';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startConfigCache, type ConfigCache } from './config-cache.ts';

describe('config cache', () => {
  useFirestoreEmulator();
  const { db } = getFirebase();
  const parameters = parametersCollection(db);

  let cache: ConfigCache | undefined;
  afterEach(() => cache?.stop());

  /** Writes a parameter straight to Firestore, as the admin API would. */
  const save = (parameter: CreateParameterInput, version = 1) =>
    parameters.doc(parameter.key).set({
      ...parameter,
      version,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

  const latestVersion: CreateParameterInput = {
    key: 'latestVersion',
    type: 'string',
    value: '2.1',
    description: '',
    countryValues: { TR: '2.2' },
  };

  /** Starts the cache and waits until it has loaded the config. */
  const start = async (safetyReloadMs = 60_000) => {
    const started = startConfigCache(db, safetyReloadMs);
    cache = started;
    await started.ready;
    return started;
  };

  const configFor = (country?: string): unknown => JSON.parse(cache?.get(country).body ?? 'null');

  /** Sets TR to 2.3 in Firestore, as an admin would, and waits until the cache serves it. */
  const changeTurkeyAndWait = async () => {
    await save({ ...latestVersion, countryValues: { TR: '2.3' } }, 2);
    await vi.waitFor(() => {
      expect(configFor('TR')).toEqual({ latestVersion: '2.3' });
    });
  };

  it('serves each country its own values and everyone else the defaults', async () => {
    await save(latestVersion);
    await start();

    expect(configFor('TR')).toEqual({ latestVersion: '2.2' });
    expect(configFor('US')).toEqual({ latestVersion: '2.1' });
    expect(configFor()).toEqual({ latestVersion: '2.1' });
  });

  it('gives identical configs the same ETag, and different ones a different ETag', async () => {
    await save(latestVersion);
    const started = await start();

    expect(started.get('US').etag).toBe(started.get(undefined).etag);
    expect(started.get('TR').etag).not.toBe(started.get(undefined).etag);
  });

  it('picks up a change made in Firestore within moments', async () => {
    await save(latestVersion);
    const started = await start();
    const before = started.get('TR');

    await changeTurkeyAndWait();
    expect(started.get('TR').etag).not.toBe(before.etag);
  });

  it('replaces its listener on schedule without leaving the old ones running', async () => {
    await save(latestVersion);
    const listens = vi.spyOn(Query.prototype, 'onSnapshot');
    const started = await start(100);

    await vi.waitFor(() => {
      expect(listens.mock.calls.length).toBeGreaterThanOrEqual(3);
    });
    await changeTurkeyAndWait();

    // Once stopped, nothing may update the cache: neither an old listener nor a new one.
    started.stop();
    await save({ ...latestVersion, countryValues: { TR: '2.4' } }, 3);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(configFor('TR')).toEqual({ latestVersion: '2.3' });
  });

  it('keeps serving the last good config if a document is corrupted', async () => {
    await save(latestVersion);
    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await db.doc('parameters/broken').set({ type: 'number', value: 'not a number' });

    await vi.waitFor(() => {
      expect(console.error).toHaveBeenCalled();
    });
    expect(configFor('TR')).toEqual({ latestVersion: '2.2' });
  });
});
