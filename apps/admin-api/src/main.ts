import {
  commaSeparatedList,
  getFirebase,
  loadEnv,
  positiveInteger,
  startServer,
} from '@codeway/server';
import { createAdminApp } from './app.ts';
import { createParameterRepository } from './parameters/parameter.repository.ts';
import { aiSettingsSchema, createSuggestionModel } from './suggestions/ai-provider.ts';
import { createSuggestionService } from './suggestions/suggestion.service.ts';

const env = loadEnv({
  CORS_ORIGINS: commaSeparatedList,
  AI_REQUESTS_PER_MINUTE: positiveInteger.default(10),
  ...aiSettingsSchema.shape,
});

const { auth, db } = getFirebase();
const parameters = createParameterRepository(db);

const app = createAdminApp({
  auth,
  parameters,
  suggestions: createSuggestionService({
    parameters,
    model: createSuggestionModel(env),
  }),
  aiRequestsPerMinute: env.AI_REQUESTS_PER_MINUTE,
  corsOrigins: env.CORS_ORIGINS,
});

await startServer({
  name: 'admin-api',
  fetch: app.fetch,
  port: env.PORT,
  onShutdown: () => db.terminate(),
});
