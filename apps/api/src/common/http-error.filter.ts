// MVP H7 (A10): uniform error envelope `{ error: { code, message, traceId, details? } }`.
// No stack traces or internal details are ever returned. Controllers may throw
// Nest exceptions whose response payload carries a stable `code`.
// `traceId`: incoming `x-request-id` header when it is a non-empty printable
// string (max 100 chars), otherwise `randomUUID()`. The same value is set on
// the `x-request-id` response header. Status/code mapping is unchanged.
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { HttpError } from './http-error';

const DEFAULT_CODES: Record<number, string> = {
  400: 'INVALID_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  500: 'INTERNAL_ERROR',
};

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'The request is invalid.',
  401: 'Authentication required.',
  403: 'You do not have permission to perform this action.',
  404: 'Not found.',
  409: 'Conflict.',
  500: 'Internal server error.',
};

const TRACE_ID_HEADER = 'x-request-id';
const TRACE_ID_MAX_LENGTH = 100;

function defaultCode(status: number): string {
  return DEFAULT_CODES[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED');
}

function defaultMessage(status: number): string {
  return DEFAULT_MESSAGES[status] ?? 'Request failed.';
}

// Control chars (C0/C1 + DEL); only printable characters are allowed.
function hasControlChars(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) return true;
  }
  return false;
}

// traceId source: incoming `x-request-id` header. Single non-empty printable
// string, max 100 chars; repeated/array/empty/invalid values are ignored.
function resolveTraceId(request: unknown): string {
  let raw: unknown;
  if (request && typeof request === 'object') {
    const headers = (request as { headers?: unknown }).headers;
    if (headers && typeof headers === 'object') {
      const record = headers as Record<string, unknown>;
      raw = record[TRACE_ID_HEADER] ?? record['X-Request-Id'] ?? record['X-REQUEST-ID'];
    }
  }
  if (
    typeof raw === 'string' &&
    raw.length > 0 &&
    raw.length <= TRACE_ID_MAX_LENGTH &&
    !hasControlChars(raw)
  ) {
    return raw;
  }
  return randomUUID();
}

interface ResponseLike {
  status(code: number): { json(body: unknown): void };
  setHeader(name: string, value: string): void;
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<ResponseLike>();

    const traceId = resolveTraceId(http.getRequest());
    response.setHeader('x-request-id', traceId);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = DEFAULT_MESSAGES[500];
    let details: unknown;
    let hasDetails = false;

    // A7 (MVP H4): explicit HttpError with stable code + optional safe details.
    if (exception instanceof HttpError) {
      status = exception.status;
      code = exception.code;
      message = exception.message;
      details = exception.details;
      hasDetails = exception.details !== undefined;
      response.status(status).json({ error: { code, message, traceId, ...(hasDetails ? { details } : {}) } });
      return;
    }

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = defaultCode(status);
      message = defaultMessage(status);

      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        message = payload;
      } else if (payload && typeof payload === 'object') {
        const record = payload as { code?: unknown; message?: unknown; details?: unknown };
        if (typeof record.code === 'string' && record.code.length > 0) {
          code = record.code;
        }
        if (typeof record.message === 'string') {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          message = record.message.map((entry) => String(entry)).join('; ');
        }
        if (record.details !== undefined) {
          details = record.details;
          hasDetails = true;
        }
      }
    }

    // Never leak stack traces or exception internals for unhandled errors.
    response.status(status).json({ error: { code, message, traceId, ...(hasDetails ? { details } : {}) } });
  }
}
