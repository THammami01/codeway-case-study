import { createApp } from '@codeway/server';
import type { Auth } from 'firebase-admin/auth';
import { cors } from 'hono/cors';
import { requireAdmin, type AdminEnv } from './auth.middleware.ts';
import type { ParameterRepository } from './parameters/parameter.repository.ts';
import { parameterRoutes } from './parameters/parameter.routes.ts';
import { suggestionRoutes } from './suggestions/suggestion.routes.ts';
import type { SuggestionService } from './suggestions/suggestion.service.ts';

interface AdminAppDependencies {
  auth: Auth;
  parameters: ParameterRepository;
  suggestions: SuggestionService;
  aiRequestsPerMinute: number;
  corsOrigins: string[];
}

export function createAdminApp({
  auth,
  parameters,
  suggestions,
  aiRequestsPerMinute,
  corsOrigins,
}: AdminAppDependencies) {
  const app = createApp<AdminEnv>();
  app.use('/v1/*', cors({ origin: corsOrigins }), requireAdmin(auth));
  return app
    .route('/v1/parameters', parameterRoutes(parameters))
    .route('/v1/parameters', suggestionRoutes(suggestions, aiRequestsPerMinute));
}

export type AdminApp = ReturnType<typeof createAdminApp>;
