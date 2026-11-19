import { buildConfigFor, type CountryCode, type Parameter } from '@codeway/shared';
import { parametersCollection } from '@codeway/server';
import type { Firestore, QuerySnapshot } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';

export interface ConfigResponse {
  body: string;
  etag: string;
}

export interface ConfigCache {
  ready: Promise<void>;
  get(country: CountryCode | undefined): ConfigResponse;
  stop(): void;
}

interface Responses {
  defaults: ConfigResponse;
  byCountry: Map<CountryCode, ConfigResponse>;
}

const RESUBSCRIBE_DELAY_MS = 1_000;

/** One live connection keeps changes in order. It's renewed on a timer in case it stops. */
export function startConfigCache(db: Firestore, safetyReloadMs: number): ConfigCache {
  const parameters = parametersCollection(db);
  const { promise: ready, resolve: markReady } = Promise.withResolvers<undefined>();
  let responses: Responses | undefined;

  /** If a document is broken, keep serving the last good config instead of crashing. */
  const rebuildFrom = (snapshot: QuerySnapshot<Parameter>) => {
    try {
      responses = buildResponses(snapshot.docs.map((doc) => doc.data()));
      markReady(undefined);
    } catch (error) {
      console.error('Could not rebuild the config, keeping the current one', error);
    }
  };

  let unsubscribe: () => void = () => undefined;
  let retry: NodeJS.Timeout | undefined;
  /** Opens a new connection. It first loads everything, then sends only changes. */
  const listen = () => {
    unsubscribe();
    unsubscribe = parameters.onSnapshot(rebuildFrom, (error) => {
      console.error('The config listener failed, listening again', error);
      retry = setTimeout(listen, RESUBSCRIBE_DELAY_MS).unref();
    });
  };
  listen();
  const safetyReload = setInterval(listen, safetyReloadMs).unref();

  return {
    ready,
    get: (country) => {
      if (responses === undefined) throw new Error('The config is not loaded yet');
      const own = country === undefined ? undefined : responses.byCountry.get(country);
      return own ?? responses.defaults;
    },
    stop: () => {
      clearInterval(safetyReload);
      clearTimeout(retry);
      unsubscribe();
    },
  };
}

function buildResponses(parameters: Parameter[]): Responses {
  const response = (country?: CountryCode): ConfigResponse => {
    const body = JSON.stringify(buildConfigFor(parameters, country));
    return { body, etag: etagOf(body) };
  };
  const countries = new Set(
    parameters.flatMap((parameter) => Object.keys(parameter.countryValues)),
  );
  return {
    defaults: response(),
    byCountry: new Map([...countries].map((country) => [country, response(country)])),
  };
}

function etagOf(body: string): string {
  return `"${createHash('sha256').update(body).digest('base64url').slice(0, 22)}"`;
}
