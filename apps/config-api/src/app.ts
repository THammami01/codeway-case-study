import { createApp } from '@codeway/server';
import { requireApiKey } from './api-key.middleware.ts';
import type { ConfigCache } from './config-cache.ts';
import { configRoutes } from './config.routes.ts';

interface ConfigAppDependencies {
  cache: ConfigCache;
  apiKeys: readonly string[];
}

export function createConfigApp({ cache, apiKeys }: ConfigAppDependencies) {
  const app = createApp({ securityHeaders: 'nosniff' });
  app.use('/v1/*', requireApiKey(apiKeys));
  return app.route('/v1/config', configRoutes(cache));
}
