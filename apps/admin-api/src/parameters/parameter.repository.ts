import type {
  ConflictDetails,
  CreateParameterInput,
  Parameter,
  UpdateParameterInput,
} from '@codeway/shared';
import { AppError, parametersCollection } from '@codeway/server';
import {
  FieldValue,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { firebaseErrorCode } from '../firebase-error.ts';

const ALREADY_EXISTS = 6;

/** Changes check the admin's starting version in a transaction, so no edit is ever lost. */
export function createParameterRepository(db: Firestore) {
  const parameters = parametersCollection(db);

  const read = async (key: string): Promise<Parameter> => {
    const parameter = (await parameters.doc(key).get()).data();
    if (parameter === undefined) throw notFound(key);
    return parameter;
  };

  const readForChange = async (
    tx: Transaction,
    ref: DocumentReference<Parameter>,
    version: number,
  ): Promise<Parameter> => {
    const current = (await tx.get(ref)).data();
    if (current === undefined) throw notFound(ref.id);
    if (current.version !== version) {
      throw new AppError('CONFLICT', 'Someone else changed this parameter after you opened it', {
        current,
      } satisfies ConflictDetails);
    }
    return current;
  };

  return {
    get: read,

    async list(): Promise<Parameter[]> {
      return (await parameters.get()).docs.map((doc) => doc.data());
    },

    async create(input: CreateParameterInput, adminUid?: string): Promise<Parameter> {
      try {
        await parameters.doc(input.key).create({
          ...input,
          version: 1,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          ...(adminUid === undefined ? {} : { updatedBy: adminUid }),
        });
      } catch (error) {
        if (firebaseErrorCode(error) === ALREADY_EXISTS) {
          throw new AppError('CONFLICT', `A parameter called "${input.key}" already exists`);
        }
        throw error;
      }
      return read(input.key);
    },

    async update(key: string, input: UpdateParameterInput, adminUid: string): Promise<Parameter> {
      const ref = parameters.doc(key);
      await db.runTransaction(async (tx) => {
        const current = await readForChange(tx, ref, input.version);
        if (current.type !== input.type) {
          throw new AppError('VALIDATION_FAILED', "A parameter's type can't be changed");
        }
        const { type: _type, version: _version, ...changes } = input;
        tx.update(ref, {
          ...changes,
          version: current.version + 1,
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: adminUid,
        });
      });
      return read(key);
    },

    async delete(key: string, version: number): Promise<void> {
      const ref = parameters.doc(key);
      await db.runTransaction(async (tx) => {
        await readForChange(tx, ref, version);
        tx.delete(ref);
      });
    },
  };
}

export type ParameterRepository = ReturnType<typeof createParameterRepository>;

function notFound(key: string): AppError {
  return new AppError('NOT_FOUND', `There is no parameter called "${key}"`);
}
