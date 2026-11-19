import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { createAnthropicSuggestionModel } from './anthropic-suggestion-model.ts';
import { MAX_OUTPUT_TOKENS } from './suggestion-prompt.ts';
import { answer, fakeFetch, request } from './testing.ts';

/** A real Anthropic client, answered by a Messages API response that ends in `stopReason`. */
function clientAnswering(stopReason: string, text?: string) {
  const { fetch, sent } = fakeFetch(() =>
    Response.json({
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-5-5',
      content: text === undefined ? [] : [{ type: 'text', text }],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    }),
  );
  return { client: new Anthropic({ apiKey: 'test-key', fetch, maxRetries: 0 }), sent };
}

describe('Anthropic suggestion model', () => {
  it('asks Claude Sonnet for structured suggestions and returns them', async () => {
    const { client, sent } = clientAnswering('end_turn', JSON.stringify(answer));

    expect(await createAnthropicSuggestionModel(client).suggest(request)).toEqual(
      answer.suggestions,
    );
    expect(sent[0]?.body).toMatchObject({
      model: 'claude-sonnet-5-5',
      max_tokens: MAX_OUTPUT_TOKENS,
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema' } },
    });
    expect(sent[0]?.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
  });

  it('treats a refusal as a failure', async () => {
    const { client } = clientAnswering('refusal');
    await expect(createAnthropicSuggestionModel(client).suggest(request)).rejects.toThrow(
      'declined',
    );
  });
});
