import { apiErrorSchema } from '@codeway/shared';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './create-app.ts';
import { AppError } from './errors.ts';

const app = createApp();
app.get('/conflict', () => {
  throw new AppError('CONFLICT', 'The parameter changed', { current: { version: 8 } });
});
app.get('/malformed', () => {
  throw new HTTPException(400, { message: 'Malformed JSON in request body' });
});
app.get('/crash', () => {
  throw new Error('database password is hunter2');
});
app.post('/echo', async (c) => c.text(await c.req.text()));

/** Parses a response body with the shared error contract, so every test also checks it. */
const errorIn = async (response: Response) => apiErrorSchema.parse(await response.json()).error;

describe('createApp', () => {
  it('answers the health check, with security headers', async () => {
    const response = await app.request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
  });

  it.each([
    ['/nope', 404, 'NOT_FOUND'],
    ['/conflict', 409, 'CONFLICT'],
    ['/malformed', 400, 'VALIDATION_FAILED'],
    ['/crash', 500, 'INTERNAL'],
  ])('answers %s with %i and the error code %s', async (path, status, code) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await app.request(path);
    expect(response.status).toBe(status);
    expect((await errorIn(response)).code).toBe(code);
  });

  it('includes the details of an expected error', async () => {
    expect(await errorIn(await app.request('/conflict'))).toEqual({
      code: 'CONFLICT',
      message: 'The parameter changed',
      details: { current: { version: 8 } },
    });
  });

  it('logs unexpected errors but never shows them to the client', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = await errorIn(await app.request('/crash'));
    expect(error.message).not.toContain('hunter2');
    expect(log).toHaveBeenCalledOnce();
  });

  it('rejects request bodies over 100 KB', async () => {
    const response = await app.request('/echo', { method: 'POST', body: 'x'.repeat(200 * 1024) });
    expect(response.status).toBe(413);
    expect((await errorIn(response)).code).toBe('VALIDATION_FAILED');
  });
});
