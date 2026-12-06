// A4 (MVP H1) temporary error envelope: { error: { code, message } }. No stack
// traces or internal details are ever returned. Controllers may throw Nest
// exceptions whose response payload carries a stable `code`.
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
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

function defaultCode(status: number): string {
  return DEFAULT_CODES[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED');
}

function defaultMessage(status: number): string {
  return DEFAULT_MESSAGES[status] ?? 'Request failed.';
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<{
      status(code: number): { json(body: unknown): void };
    }>();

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
      response.status(status).json({ error: { code, message, ...(hasDetails ? { details } : {}) } });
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
    response.status(status).json({ error: { code, message, ...(hasDetails ? { details } : {}) } });
  }
}
