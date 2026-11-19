import type { CountryCode, ParameterType, ParameterValue } from '@codeway/shared';

export interface SuggestionRequest {
  key: string;
  type: ParameterType;
  description: string;
  defaultValue: ParameterValue;
  countries: readonly CountryCode[];
}

/** Untrusted until the service has validated it. */
export interface SuggestedValue {
  country: string;
  value: unknown;
}

export interface SuggestionModel {
  suggest(request: SuggestionRequest): Promise<SuggestedValue[]>;
}
