import {
  AI_SUGGESTION_TYPES,
  parameterValueSchema,
  type CountryCode,
  type ParameterValue,
} from '@codeway/shared';
import { AppError, validationFailed } from '@codeway/server';
import type { ParameterRepository } from '../parameters/parameter.repository.ts';
import type { SuggestedValue, SuggestionModel, SuggestionRequest } from './suggestion-model.ts';

interface SuggestionServiceDependencies {
  parameters: Pick<ParameterRepository, 'get'>;
  model: SuggestionModel;
}

interface SuggestionInput {
  value: unknown;
  description: string;
  countries: readonly CountryCode[];
}

/** Gets suggestions from the AI. Nothing is saved, the admin reviews them and saves. */
export function createSuggestionService({ parameters, model }: SuggestionServiceDependencies) {
  return {
    /** Keeps only valid answers that differ from the default value. */
    async suggest(
      key: string,
      input: SuggestionInput,
    ): Promise<Record<CountryCode, ParameterValue>> {
      const parameter = await parameters.get(key);
      if (!AI_SUGGESTION_TYPES.has(parameter.type)) {
        throw new AppError(
          'VALIDATION_FAILED',
          'AI suggestions are only for String and JSON parameters, which have texts to translate.',
        );
      }
      const valueSchema = parameterValueSchema(parameter.type);
      const defaultValue = valueSchema.safeParse(input.value);
      if (!defaultValue.success) throw validationFailed(defaultValue.error.issues, ['value']);

      const asked = input.countries;
      const answers = await ask(model, {
        key: parameter.key,
        type: parameter.type,
        description: input.description,
        defaultValue: defaultValue.data,
        countries: asked,
      });

      const suggestions = answers.flatMap(({ country, value }) => {
        const valid = valueSchema.safeParse(value);
        const useful =
          asked.includes(country) &&
          valid.success &&
          valid.data !== defaultValue.data &&
          (parameter.type !== 'json' || onlyTextsDiffer(defaultValue.data, valid.data));
        return useful ? [[country, valid.data] as const] : [];
      });
      return Object.fromEntries(suggestions);
    },
  };
}

/** True if only the texts changed. Apps rely on the JSON's structure staying the same. */
function onlyTextsDiffer(original: ParameterValue, suggested: ParameterValue): boolean {
  return sameButTexts(JSON.parse(String(original)), JSON.parse(String(suggested)));
}

function sameButTexts(a: unknown, b: unknown): boolean {
  if (typeof a === 'string') return typeof b === 'string';
  if (Array.isArray(a)) {
    return (
      Array.isArray(b) && a.length === b.length && a.every((item, i) => sameButTexts(item, b[i]))
    );
  }
  if (isObject(a)) {
    if (!isObject(b)) return false;
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && sameButTexts(a[key], b[key]))
    );
  }
  return a === b;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type SuggestionService = ReturnType<typeof createSuggestionService>;

async function ask(model: SuggestionModel, request: SuggestionRequest): Promise<SuggestedValue[]> {
  try {
    return await model.suggest(request);
  } catch (error) {
    throw new AppError(
      'AI_UNAVAILABLE',
      "The AI service didn't answer. Try again, or set the values yourself.",
      undefined,
      { cause: error },
    );
  }
}
