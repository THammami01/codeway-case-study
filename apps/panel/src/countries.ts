import { COUNTRY_CODES } from '@codeway/shared';

const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });

export function countryName(code: string): string {
  return displayNames.of(code) ?? code;
}

export const COUNTRIES = [...COUNTRY_CODES]
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** By nominal GDP, largest first (IMF estimates for 2026). */
export const TOP_ECONOMIES = ['US', 'CN', 'DE', 'JP', 'GB', 'IN', 'FR', 'RU', 'IT', 'BR'];

/** Without case and accents, so "turk" finds "Türkiye". */
function simplified(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function countryMatches(country: { code: string; name: string }, search: string): boolean {
  const wanted = simplified(search.trim());
  return simplified(country.name).includes(wanted) || country.code.toLowerCase() === wanted;
}

export function countriesInUse(
  parameters: readonly { countryValues: Record<string, unknown> }[],
): string[] {
  const uses = new Map<string, number>();
  for (const { countryValues } of parameters) {
    for (const code of Object.keys(countryValues)) uses.set(code, (uses.get(code) ?? 0) + 1);
  }
  return [...uses]
    .sort(([a, aUses], [b, bUses]) => bUses - aUses || countryName(a).localeCompare(countryName(b)))
    .map(([code]) => code);
}

export function countryCount(count: number): string {
  return count === 1 ? '1 country' : `${count} countries`;
}
