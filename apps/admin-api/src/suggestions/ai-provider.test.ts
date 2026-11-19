import { describe, expect, it, vi } from 'vitest';
import { aiSettingsSchema, createSuggestionModel } from './ai-provider.ts';
import { fakeFetch, request } from './testing.ts';

describe('aiSettingsSchema', () => {
  it('treats an empty setting as not set', () => {
    expect(aiSettingsSchema.parse({ ANTHROPIC_API_KEY: '', AI_MODEL: '' })).toEqual({
      ANTHROPIC_API_KEY: undefined,
      AI_MODEL: undefined,
    });
  });
});

describe('createSuggestionModel', () => {
  it('without the API key, fails every request instead of stopping the API', async () => {
    await expect(createSuggestionModel({}).suggest(request)).rejects.toThrow(
      'ANTHROPIC_API_KEY is not set',
    );
  });

  it('sends requests to Anthropic, with the chosen model', async () => {
    // The API refuses the request, so nothing needs a real answer.
    const { fetch, sent } = fakeFetch(() => Response.json({ error: {} }, { status: 400 }));
    vi.stubGlobal('fetch', fetch);

    const model = createSuggestionModel({
      ANTHROPIC_API_KEY: 'test-key',
      AI_MODEL: 'chosen-model',
    });

    await expect(model.suggest(request)).rejects.toThrow();
    expect(sent[0]?.url).toContain('api.anthropic.com');
    expect(JSON.stringify(sent[0])).toContain('chosen-model');
  });
});
