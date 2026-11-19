import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { getFirebase } from './firebase.ts';
import { parametersCollection } from './parameters.collection.ts';
import { useFirestoreEmulator } from './testing.ts';

describe('parametersCollection', () => {
  useFirestoreEmulator();
  const { db } = getFirebase();
  const parameters = parametersCollection(db);

  it('stores the key only as the document ID, and dates as timestamps', async () => {
    await parameters.doc('latestVersion').create({
      key: 'latestVersion',
      type: 'string',
      value: '2.1',
      description: 'Latest version of the app',
      countryValues: { TR: '2.2' },
      version: 1,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: 'uid-admin',
    });

    const raw = (await db.doc('parameters/latestVersion').get()).data();
    expect(raw).not.toHaveProperty('key');
    expect(raw?.createdAt).toBeInstanceOf(Timestamp);

    const parameter = (await parameters.doc('latestVersion').get()).data();
    expect(parameter).toMatchObject({
      key: 'latestVersion',
      type: 'string',
      value: '2.1',
      countryValues: { TR: '2.2' },
      version: 1,
    });
    expect(parameter?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
  });

  it('refuses to read a corrupted document', async () => {
    await db.doc('parameters/broken').set({
      type: 'number',
      value: 'not a number',
      version: 1,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      updatedBy: 'uid-admin',
    });

    const snapshot = await parameters.doc('broken').get();
    expect(() => snapshot.data()).toThrow();
  });
});
