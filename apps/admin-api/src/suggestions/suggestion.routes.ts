import { countryCodeSchema, descriptionSchema } from '@codeway/shared';
import { validate } from '@codeway/server';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AdminEnv } from '../auth.middleware.ts';
import { rateLimitPerAdmin } from '../rate-limit.middleware.ts';
import type { SuggestionService } from './suggestion.service.ts';

const suggestionRequestSchema = z.object({
  /** Checked by the service, which knows the parameter's stored type. */
  value: z.unknown(),
  description: descriptionSchema,
  countries: z
    .array(countryCodeSchema)
    .min(1, 'Choose at least one country.')
    .transform((codes) => [...new Set(codes)]),
});

/** POST, since the value can be long JSON. Bad requests are rejected before the rate limit. */
export function suggestionRoutes(suggestions: SuggestionService, requestsPerMinute: number) {
  return new Hono<AdminEnv>().post(
    '/:key/suggestions',
    validate('json', suggestionRequestSchema),
    rateLimitPerAdmin({ limit: requestsPerMinute, windowMs: 60_000 }),
    async (c) => {
      c.header('Cache-Control', 'no-store');
      const input = c.req.valid('json');
      return c.json({ suggestions: await suggestions.suggest(c.req.param('key'), input) });
    },
  );
}
