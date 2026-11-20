import type { CountryCode, ParameterType, ParameterValue } from '@codeway/shared';
import { countryName } from './countries.ts';

export const TYPE_LABELS: Record<ParameterType, string> = {
  string: 'String',
  number: 'Number',
  boolean: 'Boolean',
  json: 'JSON',
};

export interface CountryField {
  country: CountryCode;
  text: string;
}

export function isDefault(field: CountryField, defaultText: string): boolean {
  return field.text === defaultText;
}

export function toText(type: ParameterType, value: ParameterValue): string {
  return type === 'json' ? JSON.stringify(JSON.parse(String(value)), null, 2) : String(value);
}

export function firstLine(text: string): string {
  const [first = '', ...rest] = text.split('\n');
  return rest.length > 0 ? `${first}…` : first;
}

/** A blank number gives NaN, which the schema rejects, rather than 0. */
export function fromText(type: ParameterType, text: string): unknown {
  if (type === 'number') return text.trim() === '' ? Number.NaN : Number(text);
  if (type === 'boolean') return text === 'true';
  return text;
}

export function rowsFor(text: string, min = 3, max = 12): number {
  return Math.min(max, Math.max(min, text.split('\n').length));
}

export function emptyText(type: ParameterType): string {
  return type === 'boolean' ? 'true' : '';
}

const FIELD_NAMES: Record<string, string> = {
  key: 'Key',
  value: 'Value',
  description: 'Description',
};

export function firstProblem(error: {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}): string {
  const [issue] = error.issues;
  if (issue === undefined) return '';
  const [field, country] = issue.path;
  const name =
    field === 'countryValues'
      ? countryName(String(country))
      : (FIELD_NAMES[String(field)] ?? 'Input');
  return `${name}: ${issue.message}`;
}

const TIME_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];
const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** A moment slightly ahead, from clocks that differ, counts as just now. */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 10) return 'a few seconds ago';
  const [unit, length] = TIME_UNITS.find(([, length]) => seconds >= length) ?? ['second', 1];
  return relativeTime.format(-Math.floor(seconds / length), unit);
}
