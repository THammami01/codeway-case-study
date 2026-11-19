import type { Parameter } from '@codeway/shared';
import { describe, expect, it, vi } from 'vitest';
import type { SuggestedValue, SuggestionModel } from './suggestion-model.ts';
import { createSuggestionService } from './suggestion.service.ts';

const btnText: Parameter = {
  key: 'btnText',
  type: 'string',
  value: 'Try now!',
  description: 'Paywall button text',
  countryValues: { TR: 'Hemen dene!' },
  version: 1,
  createdAt: '2026-11-12T09:00:00.000Z',
  updatedAt: '2026-11-12T09:00:00.000Z',
};

/** A service with one stored parameter and a fake AI that gives `answers` (or fails). */
const serviceWith = (parameter: Parameter, answers: SuggestedValue[] | Error) => {
  const model = {
    suggest: vi.fn<SuggestionModel['suggest']>(() =>
      answers instanceof Error ? Promise.reject(answers) : Promise.resolve(answers),
    ),
  };
  const service = createSuggestionService({
    parameters: { get: () => Promise.resolve(parameter) },
    model,
  });
  return { service, model };
};

/** A request with nothing edited. */
const unchanged = {
  value: btnText.value,
  description: btnText.description,
  countries: ['DE', 'FR', 'US'],
};

describe('suggestion service', () => {
  it('asks about the countries the admin chose, describing the parameter', async () => {
    const { service, model } = serviceWith(btnText, []);
    await service.suggest('btnText', unchanged);

    expect(model.suggest).toHaveBeenCalledWith({
      key: 'btnText',
      type: 'string',
      description: 'Paywall button text',
      defaultValue: 'Try now!',
      countries: ['DE', 'FR', 'US'],
    });
  });

  it('works from the default value and description being edited, saved or not', async () => {
    const { service, model } = serviceWith(btnText, [
      { country: 'DE', value: 'Jetzt starten!' },
      { country: 'FR', value: 'Start now!' }, // same as the new default: dropped
    ]);
    const edited = { ...unchanged, value: 'Start now!', description: 'The paywall button' };

    expect(await service.suggest('btnText', edited)).toEqual({ DE: 'Jetzt starten!' });
    expect(model.suggest).toHaveBeenCalledWith(
      expect.objectContaining({ defaultValue: 'Start now!', description: 'The paywall button' }),
    );
  });

  it('refuses a default value that does not suit the type, without asking the AI', async () => {
    const paywall: Parameter = { ...btnText, type: 'json', value: '{}', countryValues: {} };
    const { service, model } = serviceWith(paywall, []);

    await expect(
      service.suggest('paywall', { ...unchanged, value: 'not json', description: '' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ path: 'value', message: 'Must be a valid JSON object or array.' }],
    });
    expect(model.suggest).not.toHaveBeenCalled();
  });

  it.each([
    { ...btnText, type: 'number', value: 0.7, countryValues: {} },
    { ...btnText, type: 'boolean', value: true, countryValues: {} },
  ] satisfies Parameter[])(
    'refuses a $type parameter, which has no text to translate',
    async (parameter) => {
      const { service, model } = serviceWith(parameter, []);

      await expect(
        service.suggest(parameter.key, { ...unchanged, value: parameter.value }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(model.suggest).not.toHaveBeenCalled();
    },
  );

  it('keeps only valid values that differ from the default, for countries it asked about', async () => {
    const { service } = serviceWith(btnText, [
      { country: 'DE', value: 'Jetzt testen!' },
      { country: 'US', value: 'Try now!' }, // same as the default: dropped
      { country: 'FR', value: 42 }, // not text: dropped
      { country: 'JP', value: '今すぐ試す' }, // not asked for: dropped
    ]);

    expect(await service.suggest('btnText', unchanged)).toEqual({ DE: 'Jetzt testen!' });
  });

  it('checks JSON values with the parameter rules, and stores them minified', async () => {
    const paywall: Parameter = {
      ...btnText,
      type: 'json',
      value: '{"title":"Go"}',
      countryValues: {},
    };
    const { service } = serviceWith(paywall, [
      { country: 'DE', value: '{ "title": "Los" }' },
      { country: 'FR', value: 'not json' },
    ]);

    const defaults = { value: paywall.value, description: '', countries: ['DE', 'FR'] };
    expect(await service.suggest('paywall', defaults)).toEqual({ DE: '{"title":"Los"}' });
  });

  it('keeps a JSON suggestion only when just its texts differ from the default', async () => {
    const offer = '{"title":"Go","points":["Fast","Free"],"days":7,"active":true,"badge":null}';
    const paywall: Parameter = { ...btnText, type: 'json', value: offer, countryValues: {} };
    const { service } = serviceWith(paywall, [
      // Only the texts translated: kept.
      {
        country: 'DE',
        value: '{"title":"Los","points":["Schnell","Gratis"],"days":7,"active":true,"badge":null}',
      },
      // Structure changed (key renamed, item removed, number or true/false changed): dropped.
      {
        country: 'FR',
        value: '{"titre":"Va","points":["A","B"],"days":7,"active":true,"badge":null}',
      },
      {
        country: 'TR',
        value: '{"title":"Git","points":["Hızlı"],"days":7,"active":true,"badge":null}',
      },
      {
        country: 'US',
        value: '{"title":"Go!","points":["Fast","Free"],"days":3,"active":true,"badge":null}',
      },
      {
        country: 'IT',
        value: '{"title":"Vai","points":["A","B"],"days":7,"active":false,"badge":null}',
      },
    ]);

    const defaults = { value: offer, description: '', countries: ['DE', 'FR', 'TR', 'US', 'IT'] };
    expect(Object.keys(await service.suggest('paywall', defaults))).toEqual(['DE']);
  });

  it('reports a failing AI as AI_UNAVAILABLE, keeping the cause for the logs', async () => {
    const failure = new Error('timed out');
    const { service } = serviceWith(btnText, failure);

    await expect(service.suggest('btnText', unchanged)).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
      cause: failure,
    });
  });
});
