import { z } from 'zod';
import { countryCodeSchema } from './countries.ts';

export const PARAMETER_TYPES = ['string', 'number', 'boolean', 'json'] as const;
export type ParameterType = (typeof PARAMETER_TYPES)[number];

/** Only types with texts to translate. A number or true/false per country isn't considered. */
export const AI_SUGGESTION_TYPES: ReadonlySet<ParameterType> = new Set(['string', 'json']);

/** Also the Firestore document ID and the JSON key apps receive. */
export const parameterKeySchema = z
  .string()
  .trim()
  .min(1, { error: 'Enter a key.', abort: true })
  .regex(
    /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
    'Must start with a letter, use only letters, digits and _, and be at most 64 characters.',
  );

const MAX_VALUE_LENGTH = 10_000;
const textSchema = z.string().max(MAX_VALUE_LENGTH);

const jsonValueSchema = textSchema.transform((text, ctx) => {
  const parsed = tryParseJson(text);
  if (typeof parsed !== 'object' || parsed === null) {
    ctx.addIssue({ code: 'custom', message: 'Must be a valid JSON object or array.' });
    return z.NEVER;
  }
  return JSON.stringify(parsed);
});

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const valueSchemas = {
  string: textSchema,
  number: z.number({ error: 'Must be a number.' }),
  boolean: z.boolean(),
  json: jsonValueSchema,
} satisfies Record<ParameterType, z.ZodType>;

export function parameterValueSchema(type: ParameterType): z.ZodType<string | number | boolean> {
  return valueSchemas[type];
}

/** One schema per type, so the value and every country value always match `type`. */
function typedParameter<Shape extends z.ZodRawShape>(shape: Shape) {
  const variant = <Type extends ParameterType>(type: Type) =>
    z.object({
      ...shape,
      type: z.literal(type),
      value: valueSchemas[type],
      countryValues: z
        .record(countryCodeSchema, valueSchemas[type], {
          // zod only says "Invalid key in record": show the country-code message instead.
          error: (issue) => (issue.code === 'invalid_key' ? issue.issues[0]?.message : undefined),
        })
        .default({}),
    });

  return z.discriminatedUnion('type', [
    variant('string'),
    variant('number'),
    variant('boolean'),
    variant('json'),
  ]);
}

export const descriptionSchema = z.string().trim().max(200).default('');
const versionSchema = z.int().positive();
const createFields = { key: parameterKeySchema, description: descriptionSchema };

export const createParameterInputSchema = typedParameter(createFields);

export const updateParameterInputSchema = typedParameter({
  description: descriptionSchema,
  version: versionSchema,
});

export const parameterSchema = typedParameter({
  ...createFields,
  version: versionSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Absent until an admin saves it. */
  updatedBy: z.string().optional(),
});

export const conflictDetailsSchema = z.object({ current: parameterSchema });

export type CreateParameterInput = z.infer<typeof createParameterInputSchema>;
export type UpdateParameterInput = z.infer<typeof updateParameterInputSchema>;
export type Parameter = z.infer<typeof parameterSchema>;
export type ParameterValue = Parameter['value'];
export type ConflictDetails = z.infer<typeof conflictDetailsSchema>;
