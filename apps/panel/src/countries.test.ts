import { describe, expect, it } from 'vitest';
import { countriesInUse, countryMatches } from './countries.ts';

describe('countryMatches', () => {
  const turkey = { code: 'TR', name: 'Türkiye' };

  it.each([
    ['', true],
    ['türk', true],
    ['TURK', true],
    [' kiye ', true],
    ['tr', true],
    ['de', false],
  ])('finds Türkiye (TR) for %j: %s', (search, found) => {
    expect(countryMatches(turkey, search)).toBe(found);
  });
});

describe('countriesInUse', () => {
  it('lists the countries with a value, most used first, then by name', () => {
    const parameters = [
      { countryValues: { TR: '2.2' } },
      { countryValues: { TR: 'Hemen dene!', JP: '今すぐ試す', DE: 'Jetzt testen!' } },
      { countryValues: {} },
    ];
    expect(countriesInUse(parameters)).toEqual(['TR', 'DE', 'JP']);
  });
});
