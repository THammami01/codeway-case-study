import { createParameterInputSchema, updateParameterInputSchema } from '@codeway/shared';
import { validate } from '@codeway/server';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AdminEnv } from '../auth.middleware.ts';
import type { ParameterRepository } from './parameter.repository.ts';

const versionQuerySchema = z.object({ version: z.coerce.number().pipe(z.int().positive()) });

export function parameterRoutes(repository: ParameterRepository) {
  return new Hono<AdminEnv>()
    .get('/', async (c) => c.json(await repository.list()))
    .get('/:key', async (c) => c.json(await repository.get(c.req.param('key'))))
    .post('/', validate('json', createParameterInputSchema), async (c) =>
      c.json(await repository.create(c.req.valid('json'), c.get('admin').uid), 201),
    )
    .put('/:key', validate('json', updateParameterInputSchema), async (c) =>
      c.json(await repository.update(c.req.param('key'), c.req.valid('json'), c.get('admin').uid)),
    )
    .delete('/:key', validate('query', versionQuerySchema), async (c) => {
      await repository.delete(c.req.param('key'), c.req.valid('query').version);
      return c.body(null, 204);
    });
}
