import type Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { SuggestionModel } from './suggestion-model.ts';
import {
  answerSchema,
  MAX_OUTPUT_TOKENS,
  questionFor,
  SYSTEM_PROMPT,
} from './suggestion-prompt.ts';

const ANTHROPIC_MODEL = 'claude-sonnet-5-5';

export function createAnthropicSuggestionModel(
  client: Anthropic,
  model = ANTHROPIC_MODEL,
): SuggestionModel {
  return {
    async suggest(request) {
      const response = await client.beta.messages.parse({
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: betaZodOutputFormat(answerSchema) },
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: questionFor(request) }],
      });
      if (response.stop_reason === 'refusal') {
        throw new Error('The model declined to suggest values for this parameter');
      }
      if (response.parsed_output === null) {
        throw new Error(`The model gave no usable answer (stop reason: ${response.stop_reason})`);
      }
      return response.parsed_output.suggestions;
    },
  };
}
