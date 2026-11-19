import type { CountryCode } from './countries.ts';
import type { Parameter, ParameterValue } from './parameter.schema.ts';

type AppConfig = Record<string, ParameterValue>;

export type ConfigSource = Pick<Parameter, 'key' | 'value' | 'countryValues'>;

/** Keys are sorted, so the same parameters always give the same JSON, and the same ETag. */
export function buildConfigFor(
  parameters: readonly ConfigSource[],
  country?: CountryCode,
): AppConfig {
  return Object.fromEntries(
    parameters
      .toSorted((a, b) => (a.key < b.key ? -1 : 1))
      .map((parameter) => [parameter.key, valueFor(parameter, country)] as const),
  );
}

function valueFor(
  { value, countryValues }: ConfigSource,
  country: CountryCode | undefined,
): ParameterValue {
  const hasCountryValue = country !== undefined && Object.hasOwn(countryValues, country);
  return (hasCountryValue ? countryValues[country] : undefined) ?? value;
}
