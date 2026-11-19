import {
  apiErrorSchema,
  AppError,
  conflictDetailsSchema,
  type CreateParameterInput,
  type ErrorCode,
  type Parameter,
  type UpdateParameterInput,
} from '@codeway/shared';
import { hc, type ClientResponse } from 'hono/client';
import type { AdminApp } from '../../admin-api/src/app.ts';
import { idToken, signOut } from './auth.ts';

/** Same origin by default. Vite (dev) and Hosting (live) forward `/v1` to the admin API. */
const client = hc<AdminApp>(import.meta.env.VITE_ADMIN_API_URL ?? '/', {
  headers: async () => ({ Authorization: `Bearer ${await idToken()}` }),
});

export const api = {
  async listParameters() {
    return (await ok(client.v1.parameters.$get())).json();
  },
  async getParameter(key: string) {
    return (await ok(client.v1.parameters[':key'].$get({ param: { key } }))).json();
  },
  async createParameter(input: CreateParameterInput) {
    return (await ok(client.v1.parameters.$post({ json: input }))).json();
  },
  async updateParameter(key: string, input: UpdateParameterInput) {
    return (await ok(client.v1.parameters[':key'].$put({ param: { key }, json: input }))).json();
  },
  async suggestValues(
    key: string,
    input: { value: unknown; description: string; countries: string[] },
  ) {
    return (
      await ok(client.v1.parameters[':key'].suggestions.$post({ param: { key }, json: input }))
    ).json();
  },
  async deleteParameter(key: string, version: number) {
    await ok(
      client.v1.parameters[':key'].$delete({ param: { key }, query: { version: String(version) } }),
    );
  },
};

export function errorMessage(error: unknown): string {
  return error instanceof AppError
    ? error.message
    : "Can't reach the server. Check your connection and try again.";
}

export function hasCode(error: unknown, code: ErrorCode): error is AppError {
  return error instanceof AppError && error.code === code;
}

export function conflictIn(error: unknown): Parameter | undefined {
  if (!hasCode(error, 'CONFLICT')) return undefined;
  const details = conflictDetailsSchema.safeParse(error.details);
  return details.success ? details.data.current : undefined;
}

/** On 401 or 403 it also signs out, which shows the sign-in page. */
async function ok<Response extends ClientResponse<unknown>>(
  request: Promise<Response>,
): Promise<Response> {
  const response = await request;
  if (response.ok) return response;

  if (response.status === 401 || response.status === 403) await signOut();
  const body = apiErrorSchema.safeParse(await response.json().catch(() => undefined));
  if (!body.success) {
    throw new AppError('INTERNAL', 'The server ran into a problem. Please try again.');
  }
  const { code, message, details } = body.data.error;
  throw new AppError(code, message, details);
}
