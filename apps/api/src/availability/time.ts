// Shared time + validation helpers for MVP H3 (availability + pricing).
// APP_TIMEZONE from env, default Asia/Jakarta. Operating hours are stored as
// epoch-1970 UTC `time` values; read them back with UTC getters.
export const DEFAULT_APP_TIMEZONE = 'Asia/Jakarta';

export function appTimeZone(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.APP_TIMEZONE;
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  return DEFAULT_APP_TIMEZONE;
}

export interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function localParts(date: Date, timeZone: string): LocalParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
  }
  // hourCycle h23 => 00..23; normalize a stray 24 to 0 defensively.
  hour %= 24;
  const dayOfWeek = dayOfWeekUtc(year, month, day);
  return { year, month, day, hour, minute, dayOfWeek };
}

function dayOfWeekUtc(year: number, month: number, day: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(0, 0, 0, 0);
  return d.getUTCDay();
}

// Operating hours `time` columns are stored on a fixed epoch-1970 UTC date.
export interface HourMinute {
  hour: number;
  minute: number;
}

export function utcHourMinute(date: Date): HourMinute {
  return { hour: date.getUTCHours(), minute: date.getUTCMinutes() };
}

export function hourMinuteToSeconds(hm: HourMinute): number {
  return hm.hour * 3600 + hm.minute * 60;
}

// --- strict ISO-8601 datetime parsing ---------------------------------------

const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|z|([+-])(\d{2})(?::?(\d{2}))?)$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH[month - 1];
}

// ISO-8601 datetime REQUIRES an offset or `Z`; date-only values are rejected.
// Strict component validation (no Date.parse leniency / overflow normalizing).
export function parseIsoDateTimeWithOffset(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const match = ISO_DATETIME_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const fraction = match[7];
  const zone = match[8];
  const sign = match[9];
  const offsetHour = match[10] === undefined ? 0 : Number(match[10]);
  const offsetMinute = match[11] === undefined ? 0 : Number(match[11]);

  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (offsetHour > 23 || offsetMinute > 59) return null;

  let milliseconds = 0;
  if (fraction !== undefined) {
    milliseconds = Number((fraction + '000').slice(0, 3));
  }

  let offsetMinutesTotal = 0;
  if (zone !== 'Z' && zone !== 'z') {
    offsetMinutesTotal = (offsetHour * 60 + offsetMinute) * (sign === '-' ? -1 : 1);
  }

  const instant = new Date(0);
  instant.setUTCFullYear(year, month - 1, day);
  instant.setUTCHours(hour, minute, second, milliseconds);
  const result = new Date(instant.getTime() - offsetMinutesTotal * 60_000);
  return Number.isNaN(result.getTime()) ? null : result;
}

// --- duration + id validation ------------------------------------------------

export const MAX_DURATION_HOURS = 24;
export const MIN_DURATION_HOURS = 1;

export function isValidDurationHours(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_DURATION_HOURS &&
    value <= MAX_DURATION_HOURS
  );
}

// Query params arrive as strings; require a plain integer 1..24.
export function parseDurationHoursQuery(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < MIN_DURATION_HOURS || parsed > MAX_DURATION_HOURS) return null;
  return parsed;
}

export const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function isUuidFormat(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}
