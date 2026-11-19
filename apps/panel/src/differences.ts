import type { Parameter, ParameterValue, UpdateParameterInput } from '@codeway/shared';
import { diffWords } from 'diff';
import { countryName } from './countries.ts';
import { toText } from './fields.ts';

interface Piece {
  text: string;
  changed: boolean;
}

export interface Difference {
  label: string;
  theirs: string | undefined;
  yours: string | undefined;
  code: boolean;
  pieces: { theirs: Piece[]; yours: Piece[] } | undefined;
}

export function differencesBetween(theirs: Parameter, yours: UpdateParameterInput): Difference[] {
  const code = theirs.type === 'json';
  const valueText = (value: ParameterValue | undefined) =>
    value === undefined || value === '' ? undefined : toText(theirs.type, value);
  const descriptionText = (description: string) => (description === '' ? undefined : description);
  const countries = new Set([
    ...Object.keys(theirs.countryValues),
    ...Object.keys(yours.countryValues),
  ]);

  return [
    { label: 'Value', theirs: valueText(theirs.value), yours: valueText(yours.value), code },
    {
      label: 'Description',
      theirs: descriptionText(theirs.description),
      yours: descriptionText(yours.description),
      code: false,
    },
    ...[...countries].map((country) => ({
      label: countryName(country),
      theirs: valueText(theirs.countryValues[country]),
      yours: valueText(yours.countryValues[country]),
      code,
    })),
  ]
    .filter((line) => line.theirs !== line.yours)
    .map((line) => ({
      ...line,
      pieces:
        line.theirs !== undefined && line.yours !== undefined
          ? inPieces(line.theirs, line.yours)
          : undefined,
    }));
}

function inPieces(theirs: string, yours: string): { theirs: Piece[]; yours: Piece[] } {
  const changes = diffWords(theirs, yours);
  return {
    theirs: changes
      .filter((change) => !change.added)
      .map((change) => ({ text: change.value, changed: change.removed })),
    yours: changes
      .filter((change) => !change.removed)
      .map((change) => ({ text: change.value, changed: change.added })),
  };
}
