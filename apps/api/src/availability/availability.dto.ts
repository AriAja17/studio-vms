// A6 (MVP H3) manual DTO validation for availability query + quote body.
// Same { ok, value } | { ok: false } style as catalog DTOs. Unknown props invalid.
import {
  isUuidFormat,
  isValidDurationHours,
  parseDurationHoursQuery,
  parseIsoDateTimeWithOffset,
} from './time';

export interface EquipmentRequest {
  equipmentId: string;
  quantity: number;
}

export interface AvailabilityQuery {
  startsAt: Date;
  durationHours: number;
  equipment: EquipmentRequest[];
}

export interface QuoteBody extends AvailabilityQuery {
  studioId: string;
}

export type AvailabilityValidationResult<T> = { ok: true; value: T } | { ok: false };

export const MAX_EQUIPMENT_ENTRIES = 10;
export const QUERY_KEYS = ['startsAt', 'durationHours', 'equipment'] as const;
export const QUOTE_KEYS = ['studioId', 'startsAt', 'durationHours', 'equipment'] as const;
export const EQUIPMENT_REQUEST_KEYS = ['equipmentId', 'quantity'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

// Repeated `equipment=<uuid>:<quantity>` query params.
const EQUIPMENT_QUERY_PATTERN = /^([0-9a-fA-F-]{36}):(\d+)$/;

function parseEquipmentQueryParam(raw: unknown): EquipmentRequest[] | null {
  if (raw === undefined || raw === null) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const result: EquipmentRequest[] = [];
  for (const item of items) {
    if (typeof item !== 'string') return null;
    const match = EQUIPMENT_QUERY_PATTERN.exec(item);
    if (!match) return null;
    const equipmentId = match[1];
    if (!isUuidFormat(equipmentId)) return null; // invalid uuid format -> 400
    const quantity = Number(match[2]);
    if (!Number.isSafeInteger(quantity) || quantity < 1) return null;
    result.push({ equipmentId, quantity });
  }
  return result;
}

function parseEquipmentList(raw: unknown, maxItems: number): EquipmentRequest[] | null {
  if (!Array.isArray(raw) || raw.length > maxItems) return null;
  const result: EquipmentRequest[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || !hasOnlyKeys(item, EQUIPMENT_REQUEST_KEYS)) return null;
    if (!isUuidFormat(item.equipmentId)) return null;
    if (!isPositiveInteger(item.quantity)) return null;
    result.push({ equipmentId: item.equipmentId, quantity: item.quantity });
  }
  return result;
}

// GET query. `startsAt` ISO-8601 with offset/Z; `durationHours` integer 1..24.
export function validateAvailabilityQuery(input: unknown): AvailabilityValidationResult<AvailabilityQuery> {
  if (!isPlainObject(input)) return { ok: false };

  const startsAtRaw = input.startsAt;
  if (typeof startsAtRaw !== 'string') return { ok: false }; // repeated/array -> invalid
  const startsAt = parseIsoDateTimeWithOffset(startsAtRaw);
  if (startsAt === null) return { ok: false }; // bad ISO / date-only -> 400

  const durationHours = parseDurationHoursQuery(input.durationHours);
  if (durationHours === null) return { ok: false };

  const equipment = parseEquipmentQueryParam(input.equipment);
  if (equipment === null) return { ok: false };

  return { ok: true, value: { startsAt, durationHours, equipment } };
}

// POST /quotes body. Unknown props invalid; max 10 equipment entries.
export function validateQuoteBody(input: unknown): AvailabilityValidationResult<QuoteBody> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, QUOTE_KEYS)) return { ok: false };

  if (!isUuidFormat(input.studioId)) return { ok: false };

  if (typeof input.startsAt !== 'string') return { ok: false };
  const startsAt = parseIsoDateTimeWithOffset(input.startsAt);
  if (startsAt === null) return { ok: false };

  if (!isValidDurationHours(input.durationHours)) return { ok: false };

  let equipment: EquipmentRequest[] = [];
  if (input.equipment !== undefined) {
    const parsed = parseEquipmentList(input.equipment, MAX_EQUIPMENT_ENTRIES);
    if (parsed === null) return { ok: false };
    equipment = parsed;
  }

  return { ok: true, value: { studioId: input.studioId, startsAt, durationHours: input.durationHours, equipment } };
}
