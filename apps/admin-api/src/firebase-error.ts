/** Firebase error codes are text for Auth ("auth/…") but numbers for Firestore (e.g. 6). */
export function firebaseErrorCode(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
}
