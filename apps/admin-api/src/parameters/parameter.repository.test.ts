import type { CreateParameterInput, UpdateParameterInput } from '@codeway/shared';
import { getFirebase } from '@codeway/server';
import { useFirestoreEmulator } from '@codeway/server/testing';
import { describe, expect, it } from 'vitest';
import { createParameterRepository } from './parameter.repository.ts';

describe('parameter repository', () => {
  useFirestoreEmulator();
  const repository = createParameterRepository(getFirebase().db);

  const latestVersion: CreateParameterInput = {
    key: 'latestVersion',
    type: 'string',
    value: '2.1',
    description: 'Latest version of the app',
    countryValues: {},
  };

  /** An edit of `latestVersion` made by someone who opened it at `version`. */
  const edit = (version: number, value = '2.2'): UpdateParameterInput => ({
    type: 'string',
    value,
    description: 'Latest version of the app',
    countryValues: { TR: '2.3' },
    version,
  });

  describe('create', () => {
    it('refuses a key that is already taken (CONFLICT)', async () => {
      await repository.create(latestVersion, 'uid-admin');
      await expect(repository.create(latestVersion, 'uid-other')).rejects.toMatchObject({
        code: 'CONFLICT',
      });
    });
  });

  describe('update', () => {
    it('refuses an edit made from an old version, keeping the newer change (CONFLICT)', async () => {
      await repository.create(latestVersion, 'uid-admin');
      await repository.update('latestVersion', edit(1, '2.2'), 'uid-first');

      await expect(
        repository.update('latestVersion', edit(1, '9.9'), 'uid-second'),
      ).rejects.toMatchObject({
        code: 'CONFLICT',
        details: { current: { value: '2.2', version: 2 } },
      });
      expect((await repository.list())[0]?.value).toBe('2.2');
    });

    it('lets exactly one of two simultaneous edits from the same version win', async () => {
      await repository.create(latestVersion, 'uid-admin');
      const results = await Promise.allSettled([
        repository.update('latestVersion', edit(1, '2.2'), 'uid-first'),
        repository.update('latestVersion', edit(1, '2.3'), 'uid-second'),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({
        code: 'CONFLICT',
      });
      expect((await repository.list())[0]?.version).toBe(2);
    });

    it("refuses to change a parameter's type (VALIDATION_FAILED)", async () => {
      await repository.create(latestVersion, 'uid-admin');
      const asNumber: UpdateParameterInput = {
        ...edit(1),
        type: 'number',
        value: 2.2,
        countryValues: {},
      };

      await expect(repository.update('latestVersion', asNumber, 'uid-admin')).rejects.toMatchObject(
        { code: 'VALIDATION_FAILED' },
      );
    });
  });

  describe('delete', () => {
    it('refuses to delete a parameter that changed since it was opened (CONFLICT)', async () => {
      await repository.create(latestVersion, 'uid-admin');
      await repository.update('latestVersion', edit(1), 'uid-admin');

      await expect(repository.delete('latestVersion', 1)).rejects.toMatchObject({
        code: 'CONFLICT',
      });
      expect(await repository.list()).toHaveLength(1);
    });
  });

  it.each([
    ['update', () => repository.update('missing', edit(1), 'uid-admin')],
    ['delete', () => repository.delete('missing', 1)],
  ])('%s refuses a parameter that does not exist (NOT_FOUND)', async (_operation, change) => {
    await expect(change()).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
