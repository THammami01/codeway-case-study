import { z } from 'zod';

export const positiveInteger = z.coerce.number().int().positive();

const portSchema = positiveInteger.max(65_535);

export const commaSeparatedList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item !== ''),
  )
  .pipe(z.array(z.string()).min(1, 'Must list at least one value'));

export function loadEnv<Shape extends z.ZodRawShape>(
  shape: Shape,
  source: Record<string, string | undefined> = process.env,
) {
  const result = z.object({ PORT: portSchema, ...shape }).safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
