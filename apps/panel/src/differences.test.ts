import type { Parameter } from '@codeway/shared';
import { describe, expect, it } from 'vitest';
import { differencesBetween } from './differences.ts';

const theirs: Parameter = {
  key: 'btnText',
  type: 'string',
  value: 'Try it now',
  description: 'Paywall button text',
  countryValues: { TR: 'Hemen dene!' },
  version: 2,
  createdAt: '2026-11-19T09:00:00.000Z',
  updatedAt: '2026-11-19T10:00:00.000Z',
};

describe('differencesBetween', () => {
  it('lists only what differs, marks the differing words, and shows a missing value as none', () => {
    const yours = {
      type: 'string',
      value: 'Try it today',
      description: 'Paywall button text',
      countryValues: { TR: 'Hemen dene!', DE: 'Jetzt testen!' },
      version: 1,
    } as const;

    expect(differencesBetween(theirs, yours)).toEqual([
      {
        label: 'Value',
        theirs: 'Try it now',
        yours: 'Try it today',
        code: false,
        pieces: {
          theirs: [
            { text: 'Try it ', changed: false },
            { text: 'now', changed: true },
          ],
          yours: [
            { text: 'Try it ', changed: false },
            { text: 'today', changed: true },
          ],
        },
      },
      {
        label: 'Germany',
        theirs: undefined,
        yours: 'Jetzt testen!',
        code: false,
        pieces: undefined,
      },
    ]);
  });
});
