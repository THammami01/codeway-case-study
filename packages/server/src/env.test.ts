import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { commaSeparatedList, loadEnv, positiveInteger } from './env.ts';

describe('positiveInteger', () => {
  it('reads a whole number above zero', () => {
    expect(positiveInteger.parse('10')).toBe(10);
  });

  it.each(['0', '1.5', 'ten', ''])('refuses %j', (value) => {
    expect(positiveInteger.safeParse(value).success).toBe(false);
  });
});

describe('commaSeparatedList', () => {
  it('splits, trims and drops empty items', () => {
    expect(commaSeparatedList.parse(' a, b ,,c ')).toEqual(['a', 'b', 'c']);
  });

  it('needs at least one value', () => {
    expect(commaSeparatedList.safeParse(' , ').success).toBe(false);
  });
});

describe('loadEnv', () => {
  const shape = { API_KEYS: z.string().min(1) };

  it("returns typed settings, with PORT as a number, plus the service's own", () => {
    expect(loadEnv(shape, { PORT: '3001', API_KEYS: 'secret' })).toEqual({
      PORT: 3001,
      API_KEYS: 'secret',
    });
  });

  it.each([
    [{ API_KEYS: 'secret' }, 'PORT'],
    [{ PORT: 'abc', API_KEYS: 'secret' }, 'PORT'],
    [{ PORT: '70000', API_KEYS: 'secret' }, 'PORT'],
    [{ PORT: '3001' }, 'API_KEYS'],
  ])('refuses to start with %j and names %s', (source, setting) => {
    expect(() => loadEnv(shape, source)).toThrow(setting);
  });
});
