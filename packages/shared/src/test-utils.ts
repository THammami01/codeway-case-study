import { expect, it } from 'vitest';
import type { z } from 'zod';

export function itValidates(schema: z.ZodType, rows: [input: unknown, valid: boolean][]): void {
  it.each(rows)('%j → valid: %s', (input, valid) => {
    expect(schema.safeParse(input).success).toBe(valid);
  });
}
