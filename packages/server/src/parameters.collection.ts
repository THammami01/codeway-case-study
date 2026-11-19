import { parameterSchema, type Parameter } from '@codeway/shared';
import {
  Timestamp,
  type CollectionReference,
  type FieldValue,
  type Firestore,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
  type WithFieldValue,
} from 'firebase-admin/firestore';
import { z } from 'zod';

type WithoutKeyAndDates<T> = T extends unknown ? Omit<T, 'key' | 'createdAt' | 'updatedAt'> : never;

type ParameterDocument = WithoutKeyAndDates<Parameter> & {
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

const storedDatesSchema = z.object({
  createdAt: z.instanceof(Timestamp),
  updatedAt: z.instanceof(Timestamp),
});

const parameterConverter: FirestoreDataConverter<Parameter, ParameterDocument> = {
  toFirestore(parameter: WithFieldValue<Parameter>): WithFieldValue<ParameterDocument> {
    const { key: _key, createdAt, updatedAt, ...fields } = parameter;
    return { ...fields, createdAt: toTimestamp(createdAt), updatedAt: toTimestamp(updatedAt) };
  },

  /** Checks everything it reads, so bad data causes an error instead of reaching apps. */
  fromFirestore(snapshot: QueryDocumentSnapshot): Parameter {
    const data = snapshot.data();
    const { createdAt, updatedAt } = storedDatesSchema.parse(data);
    return parameterSchema.parse({
      ...data,
      key: snapshot.id,
      createdAt: createdAt.toDate().toISOString(),
      updatedAt: updatedAt.toDate().toISOString(),
    });
  },
};

function toTimestamp(date: string | FieldValue): Timestamp | FieldValue {
  return typeof date === 'string' ? Timestamp.fromDate(new Date(date)) : date;
}

export function parametersCollection(
  db: Firestore,
): CollectionReference<Parameter, ParameterDocument> {
  return db.collection('parameters').withConverter(parameterConverter);
}
