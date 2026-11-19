import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { createAnthropicSuggestionModel } from './anthropic-suggestion-model.ts';
import type { SuggestionModel } from './suggestion-model.ts';

/** An empty setting, like `ANTHROPIC_API_KEY=`, counts as not set. */
const optionalSetting = z
  .string()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

export const aiSettingsSchema = z.object({
  ANTHROPIC_API_KEY: optionalSetting,
  AI_MODEL: optionalSetting,
});

/** Without the key, only the suggestions endpoint fails (503), but the API still runs. */
export function createSuggestionModel({
  ANTHROPIC_API_KEY: apiKey,
  AI_MODEL: model,
}: z.infer<typeof aiSettingsSchema>): SuggestionModel {
  if (apiKey === undefined) {
    return { suggest: () => Promise.reject(new Error('ANTHROPIC_API_KEY is not set')) };
  }
  // 15 s per attempt, and one retry.
  const client = new Anthropic({ apiKey, timeout: 15_000, maxRetries: 1 });
  return createAnthropicSuggestionModel(client, model);
}
