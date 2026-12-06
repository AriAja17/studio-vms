// A7 (MVP H4): explicit HTTP error with stable code + optional details.
// Mapped by HttpErrorFilter to `{ error: { code, message, traceId, details? } }`.
// Never leaks internals; `details` carries only safe, caller-facing data.
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
