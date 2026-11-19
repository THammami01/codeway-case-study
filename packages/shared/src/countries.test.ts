import { describe, expect, it } from 'vitest';
import { countryCodeSchema, normalizeCountry } from './countries.ts';
import { itValidates } from './test-utils.ts';

describe('countryCodeSchema', () => {
  itValidates(countryCodeSchema, [
    ['TR', true],
    ['UK', false], // the United Kingdom is GB
    ['tr', false], // codes are uppercase
    ['TUR', false],
  ]);
});

describe('normalizeCountry', () => {
  it.each([
    [' tr ', 'TR'],
    ['uk', undefined], // not an ISO code: the United Kingdom is GB
    ['', undefined],
    [undefined, undefined],
  ])('%j → %j', (input, expected) => {
    expect(normalizeCountry(input)).toBe(expected);
  });
});
