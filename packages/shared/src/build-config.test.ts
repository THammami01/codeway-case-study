import { describe, expect, it } from 'vitest';
import { buildConfigFor, type ConfigSource } from './build-config.ts';

const paywall = '{"products":["weekly"]}';

const parameters: ConfigSource[] = [
  { key: 'latestVersion', value: '2.1', countryValues: { TR: '2.2' } },
  { key: 'freeUsageLimit', value: 5, countryValues: { DE: 3 } },
  { key: 'onboardingEnabled', value: true, countryValues: { TR: false } },
  { key: 'paywallStructure', value: paywall, countryValues: {} },
];

const defaults = {
  freeUsageLimit: 5,
  latestVersion: '2.1',
  onboardingEnabled: true,
  paywallStructure: paywall,
};

describe('buildConfigFor', () => {
  it.each([
    { country: 'TR', ownValues: { latestVersion: '2.2', onboardingEnabled: false } },
    { country: 'DE', ownValues: { freeUsageLimit: 3 } },
  ])('gives $country its own values and the defaults for the rest', ({ country, ownValues }) => {
    expect(buildConfigFor(parameters, country)).toEqual({ ...defaults, ...ownValues });
  });

  it.each([
    { who: 'US, which has no values of its own', country: 'US' },
    { who: 'apps that send no country', country: undefined },
  ])('gives the defaults to $who', ({ country }) => {
    expect(buildConfigFor(parameters, country)).toEqual(defaults);
  });

  it("serves JSON values as JSON text, as in the brief's sample", () => {
    expect(buildConfigFor(parameters).paywallStructure).toBe(paywall);
  });

  it('always orders the keys the same way, whatever the input order', () => {
    const fromReversed = buildConfigFor(parameters.toReversed(), 'TR');
    expect(JSON.stringify(fromReversed)).toBe(JSON.stringify(buildConfigFor(parameters, 'TR')));
    expect(Object.keys(fromReversed)).toEqual(Object.keys(defaults));
  });

  it('only uses values set for that exact country', () => {
    expect(buildConfigFor(parameters, 'toString')).toEqual(defaults);
  });
});
