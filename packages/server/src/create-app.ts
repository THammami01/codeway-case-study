import { Hono, type Context, type Env } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { BlankEnv } from 'hono/types';
import { AppError, toErrorResponse } from './errors.ts';

const MAX_BODY_BYTES = 100 * 1024;

interface AppOptions {
  securityHeaders?: 'all' | 'nosniff';
}

const nosniff = createMiddleware(async (c, next) => {
  await next();
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
});

/** Logs only server errors (5xx). Cloud Run already logs every request. */
export function createApp<E extends Env = BlankEnv>({
  securityHeaders = 'all',
}: AppOptions = {}): Hono<E> {
  const app = new Hono<E>();

  const respond = (c: Context, error: unknown) => {
    const { status, body } = toErrorResponse(error);
    if (status >= 500) console.error(error);
    return c.json(body, status);
  };

  app.use(securityHeaders === 'all' ? secureHeaders() : nosniff);
  app.use(
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        respond(c, new HTTPException(413, { message: 'The request body is too large' })),
    }),
  );
  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.notFound((c) =>
    respond(c, new AppError('NOT_FOUND', `No route for ${c.req.method} ${c.req.path}`)),
  );
  app.onError((error, c) => respond(c, error));

  return app;
}
