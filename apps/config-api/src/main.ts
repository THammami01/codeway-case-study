import {
  commaSeparatedList,
  getFirebase,
  loadEnv,
  positiveInteger,
  startServer,
} from '@codeway/server';
import { createConfigApp } from './app.ts';
import { startConfigCache } from './config-cache.ts';

const env = loadEnv({
  CONFIG_API_KEYS: commaSeparatedList,
  SAFETY_RELOAD_SECONDS: positiveInteger.default(300),
});

const { db } = getFirebase();
const cache = startConfigCache(db, env.SAFETY_RELOAD_SECONDS * 1_000);

// Only listen once loaded, so no app ever gets an empty config.
await cache.ready;

await startServer({
  name: 'config-api',
  fetch: createConfigApp({ cache, apiKeys: env.CONFIG_API_KEYS }).fetch,
  port: env.PORT,
  onShutdown: async () => {
    cache.stop();
    await db.terminate();
  },
});
