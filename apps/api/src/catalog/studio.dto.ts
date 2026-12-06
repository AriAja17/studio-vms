// A5 (MVP H2) manual DTO validation for studio create/update.
// Same pattern as apps/api/src/auth/register-customer.dto.ts:
// returns { ok: true, value } or { ok: false }. Unknown properties are invalid.
// PATCH semantics: every field optional, but at least one known field present.

export type StudioStatus = 'ACTIVE' | 'INACTIVE';

// DB CHECK allows 1; the API only permits 15/30/60. Default 15.
export type StartGranularityMinutes = 15 | 30 | 60;

export interface StudioOperatingHourInput {
  dayOfWeek: number; // integer 0..6 (0 = Sunday)
  opensAt: string; // "HH:mm" local wall-clock
  closesAt: string; // "HH:mm" local wall-clock, strictly after opensAt
}

export interface StudioCreateInput {
  name: string; // non-empty, max 200
  hourlyRate: bigint; // integer >= 0; number or numeric string accepted, converted to BigInt
  status: StudioStatus; // default ACTIVE
  facilities?: string; // max 2000
  operatingHours?: StudioOperatingHourInput[]; // max 7, unique dayOfWeek
  startGranularityMinutes: StartGranularityMinutes; // default 15
}

export type StudioUpdateInput = Partial<StudioCreateInput>;

export type StudioValidationResult<T> = { ok: true; value: T } | { ok: false };

export const STUDIO_MAX_NAME_LENGTH = 200;
export const STUDIO_MAX_FACILITIES_LENGTH = 2000;
export const OPERATING_HOURS_MAX_ITEMS = 7;
export const START_GRANULARITY_MINUTES_OPTIONS: readonly number[] = [15, 30, 60];
export const DEFAULT_START_GRANULARITY_MINUTES: StartGranularityMinutes = 15;

const STUDIO_KEYS = [
  'name',
  'hourlyRate',
  'status',
  'facilities',
  'operatingHours',
  'startGranularityMinutes',
] as const;

const HOURS_KEYS = ['dayOfWeek', 'opensAt', 'closesAt'] as const;
const HHMM_PATTERN = /^(0\d|1\d|2[0-3]):[0-5]\d$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function parseStudioStatus(value: unknown): StudioStatus | null {
  return value === 'ACTIVE' || value === 'INACTIVE' ? value : null;
}

// hourlyRate: integer >= 0; accept number or numeric string; convert to BigInt.
function parseNonNegativeIntegerBigInt(value: unknown): bigint | null {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) return null;
    return BigInt(value);
  }
  if (typeof value === 'string') {
    if (!/^\d+$/.test(value)) return null; // no sign, no decimals, no whitespace
    try {
      return BigInt(value);
    } catch {
      return null;
    }
  }
  return null;
}

function isValidName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= STUDIO_MAX_NAME_LENGTH;
}

function minutesOfDay(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

export function validateOperatingHours(value: unknown): StudioOperatingHourInput[] | null {
  if (!Array.isArray(value) || value.length > OPERATING_HOURS_MAX_ITEMS) return null;
  const seenDays = new Set<number>();
  const result: StudioOperatingHourInput[] = [];
  for (const item of value) {
    if (!isPlainObject(item) || !hasOnlyKeys(item, HOURS_KEYS)) return null;
    const { dayOfWeek, opensAt, closesAt } = item;
    if (typeof dayOfWeek !== 'number' || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return null;
    }
    if (typeof opensAt !== 'string' || !HHMM_PATTERN.test(opensAt)) return null;
    if (typeof closesAt !== 'string' || !HHMM_PATTERN.test(closesAt)) return null;
    if (minutesOfDay(opensAt) >= minutesOfDay(closesAt)) return null; // opensAt < closesAt
    if (seenDays.has(dayOfWeek)) return null; // unique dayOfWeek
    seenDays.add(dayOfWeek);
    result.push({ dayOfWeek, opensAt, closesAt });
  }
  return result;
}

export function validateStudioCreate(input: unknown): StudioValidationResult<StudioCreateInput> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, STUDIO_KEYS)) return { ok: false };

  const { name, hourlyRate, status, facilities, operatingHours, startGranularityMinutes } = input;

  if (!isValidName(name)) return { ok: false };

  const parsedRate = parseNonNegativeIntegerBigInt(hourlyRate);
  if (parsedRate === null) return { ok: false };

  let parsedStatus: StudioStatus = 'ACTIVE';
  if (status !== undefined) {
    const s = parseStudioStatus(status);
    if (s === null) return { ok: false };
    parsedStatus = s;
  }

  let parsedFacilities: string | undefined;
  if (facilities !== undefined) {
    if (typeof facilities !== 'string' || facilities.length > STUDIO_MAX_FACILITIES_LENGTH) {
      return { ok: false };
    }
    parsedFacilities = facilities;
  }

  let parsedHours: StudioOperatingHourInput[] | undefined;
  if (operatingHours !== undefined) {
    const hours = validateOperatingHours(operatingHours);
    if (hours === null) return { ok: false };
    parsedHours = hours;
  }

  let parsedGranularity: StartGranularityMinutes = DEFAULT_START_GRANULARITY_MINUTES;
  if (startGranularityMinutes !== undefined) {
    if (
      typeof startGranularityMinutes !== 'number' ||
      !START_GRANULARITY_MINUTES_OPTIONS.includes(startGranularityMinutes)
    ) {
      return { ok: false };
    }
    parsedGranularity = startGranularityMinutes as StartGranularityMinutes;
  }

  const value: StudioCreateInput = {
    name,
    hourlyRate: parsedRate,
    status: parsedStatus,
    startGranularityMinutes: parsedGranularity,
  };
  if (parsedFacilities !== undefined) value.facilities = parsedFacilities;
  if (parsedHours !== undefined) value.operatingHours = parsedHours;

  return { ok: true, value };
}

export function validateStudioUpdate(input: unknown): StudioValidationResult<StudioUpdateInput> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, STUDIO_KEYS)) return { ok: false };

  const keys = Object.keys(input).filter((key) => (STUDIO_KEYS as readonly string[]).includes(key));
  if (keys.length === 0) return { ok: false }; // at least one present

  const value: StudioUpdateInput = {};

  if ('name' in input) {
    if (!isValidName(input.name)) return { ok: false };
    value.name = input.name;
  }

  if ('hourlyRate' in input) {
    const parsedRate = parseNonNegativeIntegerBigInt(input.hourlyRate);
    if (parsedRate === null) return { ok: false };
    value.hourlyRate = parsedRate;
  }

  if ('status' in input) {
    const s = parseStudioStatus(input.status);
    if (s === null) return { ok: false };
    value.status = s;
  }

  if ('facilities' in input) {
    if (typeof input.facilities !== 'string' || input.facilities.length > STUDIO_MAX_FACILITIES_LENGTH) {
      return { ok: false };
    }
    value.facilities = input.facilities;
  }

  if ('operatingHours' in input) {
    const hours = validateOperatingHours(input.operatingHours);
    if (hours === null) return { ok: false };
    value.operatingHours = hours;
  }

  if ('startGranularityMinutes' in input) {
    if (
      typeof input.startGranularityMinutes !== 'number' ||
      !START_GRANULARITY_MINUTES_OPTIONS.includes(input.startGranularityMinutes)
    ) {
      return { ok: false };
    }
    value.startGranularityMinutes = input.startGranularityMinutes as StartGranularityMinutes;
  }

  return { ok: true, value };
}
