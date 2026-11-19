import { describe, expect, it } from 'vitest';
import { firstLine, firstProblem, fromText, timeAgo, toText } from './fields.ts';

describe('toText and fromText', () => {
  it.each([
    ['string', 'Try now!', 'Try now!'],
    ['number', 0.7, '0.7'],
    ['boolean', false, 'false'],
  ] as const)('turn the %s %j into %j and back', (type, value, text) => {
    expect(toText(type, value)).toBe(text);
    expect(fromText(type, text)).toBe(value);
  });

  it('reads a blank number as NaN, so it is rejected rather than saved as 0', () => {
    expect(fromText('number', ' ')).toBeNaN();
  });

  it('indents JSON for editing', () => {
    expect(toText('json', '{"steps":[1,2]}')).toBe('{\n  "steps": [\n    1,\n    2\n  ]\n}');
  });
});

describe('firstLine', () => {
  it.each([
    ['Try now!', 'Try now!'],
    ['Str\n123', 'Str…'],
    ['\nStarts on the second line', '…'],
  ])('shows %j as %j', (text, line) => {
    expect(firstLine(text)).toBe(line);
  });
});

describe('firstProblem', () => {
  it.each([
    [['key'], 'Key: Too short'],
    [['countryValues', 'TR'], 'Türkiye: Too short'],
    [[], 'Input: Too short'],
  ])('names the field of %j', (path, expected) => {
    expect(firstProblem({ issues: [{ path, message: 'Too short' }] })).toBe(expected);
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-11-19T12:00:00Z');
  const ago = (seconds: number) => timeAgo(new Date(now - seconds * 1000).toISOString(), now);

  it('tells a past moment in the largest unit that fits', () => {
    expect(ago(0)).toBe('a few seconds ago');
    expect(ago(9)).toBe('a few seconds ago');
    expect(ago(12)).toBe('12 seconds ago');
    expect(ago(60)).toBe('1 minute ago');
    expect(ago(3 * 3600 + 59)).toBe('3 hours ago');
    expect(ago(24 * 3600)).toBe('yesterday');
  });

  it('treats a moment slightly ahead, from clocks that differ, as just now', () => {
    expect(ago(-5)).toBe('a few seconds ago');
  });
});
