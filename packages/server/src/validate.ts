import { zValidator } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import type { z } from 'zod';
import { AppError } from './errors.ts';

export function validate<Target extends keyof ValidationTargets, Schema extends z.ZodType>(
  target: Target,
  schema: Schema,
) {
  return zValidator(target, schema, (result) => {
    if (!result.success) throw validationFailed(result.error.issues);
  });
}

/** If only part of the request was checked (e.g. `value`), `within` puts its name in front. */
export function validationFailed(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
  within: readonly PropertyKey[] = [],
): AppError {
  const problems = issues.map((issue) => ({
    path: [...within, ...issue.path].map(String).join('.'),
    message: issue.message,
  }));
  return new AppError('VALIDATION_FAILED', 'The request is invalid', problems);
}
