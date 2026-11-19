import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  createParameterInputSchema,
  parameterKeySchema,
  updateParameterInputSchema,
  type Parameter,
} from './parameter.schema.ts';
import { itValidates } from './test-utils.ts';

const create = (type: string, value: unknown, extra: object = {}) => ({
  key: 'k',
  type,
  value,
  ...extra,
});

describe('parameterKeySchema', () => {
  itValidates(parameterKeySchema, [
    ['btn_text2', true],
    ['x'.repeat(64), true],
    ['2fast', false],
    ['has-dash', false],
    ['x'.repeat(65), false],
  ]);

  it('trims surrounding whitespace', () => {
    expect(parameterKeySchema.parse('  minVersion ')).toBe('minVersion');
  });

  it('asks for a missing key, rather than explaining the format', () => {
    const issues = parameterKeySchema.safeParse('  ').error?.issues ?? [];
    expect(issues.map((issue) => issue.message)).toEqual(['Enter a key.']);
  });
});

describe('createParameterInputSchema', () => {
  describe('the value must match the type', () => {
    itValidates(createParameterInputSchema, [
      [create('string', 'Try now!'), true],
      [create('string', ''), true],
      [create('number', 0.7), true],
      [create('boolean', false), true],
      [create('json', '{"products":["weekly"]}'), true],
      [create('json', '[1, 2]'), true],
      [create('string', 5), false],
      [create('number', '0.7'), false],
      [create('number', Number.NaN), false], // what the panel reads from a blank number field
      [create('boolean', 'true'), false],
      [create('json', 'not json'), false],
      [create('json', '5'), false], // valid JSON, but not an object or an array
      [create('json', { a: 1 }), false], // must be JSON text
      [create('color', 'red'), false], // unknown type
    ]);
  });

  describe('country values must use real country codes and the same type', () => {
    itValidates(createParameterInputSchema, [
      [create('string', '2.1', { countryValues: { TR: '2.2', DE: '2.0' } }), true],
      [create('string', '2.1', { countryValues: { TR: 2.2 } }), false],
    ]);
  });

  it('says when a value is not a number', () => {
    const [issue] =
      createParameterInputSchema.safeParse(create('number', Number.NaN)).error?.issues ?? [];
    expect(issue?.message).toBe('Must be a number.');
  });

  it('explains why a country code is rejected', () => {
    const input = create('string', '2.1', { countryValues: { UK: '2.2' } });
    const [issue] = createParameterInputSchema.safeParse(input).error?.issues ?? [];
    expect(issue?.path).toEqual(['countryValues', 'UK']);
    expect(issue?.message).toContain('ISO 3166-1 alpha-2');
  });

  describe('the description is at most 200 characters', () => {
    itValidates(createParameterInputSchema, [
      [create('string', 'x', { description: 'x'.repeat(200) }), true],
      [create('string', 'x', { description: 'x'.repeat(201) }), false],
    ]);
  });

  it('minifies JSON values, including country values', () => {
    const input = create('json', '{ "a": [1, 2] }', { countryValues: { TR: '{ "a": [] }' } });
    expect(createParameterInputSchema.parse(input)).toMatchObject({
      value: '{"a":[1,2]}',
      countryValues: { TR: '{"a":[]}' },
    });
  });

  it('defaults the description to "" and country values to {}', () => {
    expect(createParameterInputSchema.parse(create('boolean', true))).toEqual({
      key: 'k',
      type: 'boolean',
      value: true,
      description: '',
      countryValues: {},
    });
  });
});

describe('updateParameterInputSchema', () => {
  const update = (version: unknown) => ({ type: 'number', value: 3, version });

  describe('the version is a positive integer', () => {
    itValidates(updateParameterInputSchema, [
      [update(1), true],
      [update(0), false],
      [update(1.5), false],
      [update(undefined), false],
    ]);
  });
});

describe('parameterSchema', () => {
  it('ties the value and the country values to the type', () => {
    type NumberParameter = Extract<Parameter, { type: 'number' }>;
    expectTypeOf<NumberParameter['value']>().toEqualTypeOf<number>();
    expectTypeOf<NumberParameter['countryValues']>().toEqualTypeOf<Record<string, number>>();
  });
});
