export const ADMIN_CLAIM = 'admin';

export function isAdmin(claims: Record<string, unknown>): boolean {
  return claims[ADMIN_CLAIM] === true;
}
