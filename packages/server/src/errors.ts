import { AppError, ERROR_CODES, type ApiError, type ErrorCode } from '@codeway/shared';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export { AppError };

const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  AI_UNAVAILABLE: 503,
} as const satisfies Record<ErrorCode, ContentfulStatusCode>;

interface ErrorResponse {
  status: ContentfulStatusCode;
  body: ApiError;
}

/** Unexpected errors get a generic `INTERNAL` answer, so internal details never leak. */
export function toErrorResponse(error: unknown): ErrorResponse {
  if (error instanceof AppError) {
    return {
      status: ERROR_STATUS[error.code],
      body: errorBody(error.code, error.message, error.details),
    };
  }
  if (error instanceof HTTPException) {
    // Hono's own errors, e.g. malformed JSON or a body that is too large.
    return { status: error.status, body: errorBody(codeForStatus(error.status), error.message) };
  }
  return { status: 500, body: errorBody('INTERNAL', 'Something went wrong. Please try again.') };
}

function codeForStatus(status: number): ErrorCode {
  const exact = ERROR_CODES.find((code) => ERROR_STATUS[code] === status);
  return exact ?? (status < 500 ? 'VALIDATION_FAILED' : 'INTERNAL');
}

function errorBody(code: ErrorCode, message: string, details?: unknown): ApiError {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}
