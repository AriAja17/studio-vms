// A9 (MVP H6): manual DTO validation for booking list filters + status updates.
// Same { ok, value } | { ok: false } style as orders/catalog DTOs.
// Unknown props invalid; dates strict `YYYY-MM-DD` valid calendar dates.
export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_TRANSITIONS = ['CHECKED_IN', 'COMPLETED'] as const;
export type BookingStatusTransition = (typeof BOOKING_STATUS_TRANSITIONS)[number];

export interface BookingListFilter {
  status?: BookingStatus;
  /** `YYYY-MM-DD` single-day filter on startsAt (calendar day, UTC). */
  date?: string;
  /** `YYYY-MM-DD` inclusive lower bound on startsAt (calendar day, UTC). */
  from?: string;
  /** `YYYY-MM-DD` inclusive upper bound on startsAt (calendar day, UTC). */
  to?: string;
}

export type BookingValidationResult<T> = { ok: true; value: T } | { ok: false };

export const LIST_FILTER_KEYS = ['status', 'date', 'from', 'to'] as const;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH[month - 1];
}

// Strict `YYYY-MM-DD`, valid calendar date (no overflow normalizing).
export function isValidCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  return true;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === 'string' && (BOOKING_STATUSES as readonly string[]).includes(value);
}

// `?status=&date=&from=&to=`. Optional query; unknown props invalid; from <= to.
export function validateListFilter(query: unknown): BookingValidationResult<BookingListFilter> {
  if (query === undefined || query === null) return { ok: true, value: {} };
  if (!isPlainObject(query)) return { ok: false };
  if (!hasOnlyKeys(query, LIST_FILTER_KEYS)) return { ok: false };

  const value: BookingListFilter = {};

  if (query.status !== undefined) {
    if (!isBookingStatus(query.status)) return { ok: false };
    value.status = query.status;
  }

  if (query.date !== undefined) {
    if (!isValidCalendarDate(query.date)) return { ok: false };
    value.date = query.date;
  }

  if (query.from !== undefined) {
    if (!isValidCalendarDate(query.from)) return { ok: false };
    value.from = query.from;
  }

  if (query.to !== undefined) {
    if (!isValidCalendarDate(query.to)) return { ok: false };
    value.to = query.to;
  }

  if (value.from !== undefined && value.to !== undefined && value.from > value.to) return { ok: false };

  return { ok: true, value };
}

// Status mutation body. Exactly `{ status: 'CHECKED_IN' | 'COMPLETED' }`.
export function validateStatusUpdate(body: unknown): BookingValidationResult<{ status: BookingStatusTransition }> {
  if (!isPlainObject(body)) return { ok: false };
  if (!hasOnlyKeys(body, ['status'])) return { ok: false };
  const status = body.status;
  if (status !== 'CHECKED_IN' && status !== 'COMPLETED') return { ok: false };
  if (Object.keys(body).length !== 1) return { ok: false };
  return { ok: true, value: { status } };
}
