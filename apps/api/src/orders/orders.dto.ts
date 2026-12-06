// A7 (MVP H4): manual DTO validation for POST /orders + Idempotency-Key.
// Same { ok, value } | { ok: false } style as catalog/availability DTOs.
// Unknown props invalid; duplicate equipment merged (reuse mergeEquipmentRequests);
// `startsAt` strict ISO-8601 with offset/Z (reuse availability time parser);
// `durationHours` integer 1..24; `equipment` optional array max 10.
import { EquipmentRequest, MAX_EQUIPMENT_ENTRIES, EQUIPMENT_REQUEST_KEYS } from '../availability/availability.dto';
import { mergeEquipmentRequests } from '../availability/availability.service';
import { isUuidFormat, isValidDurationHours, parseIsoDateTimeWithOffset } from '../availability/time';

export interface CreateOrderInput {
  studioId: string;
  startsAt: Date;
  durationHours: number;
  equipment: EquipmentRequest[]; // merged, one per equipmentId
}

export type OrderValidationResult<T> = { ok: true; value: T } | { ok: false };

export const CREATE_ORDER_KEYS = ['studioId', 'startsAt', 'durationHours', 'equipment'] as const;

const IDEMPOTENCY_KEY_MAX_LENGTH = 200;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

function parseEquipmentList(raw: unknown): EquipmentRequest[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_EQUIPMENT_ENTRIES) return null;
  const result: EquipmentRequest[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || !hasOnlyKeys(item, EQUIPMENT_REQUEST_KEYS)) return null;
    if (!isUuidFormat(item.equipmentId)) return null;
    if (!isPositiveInteger(item.quantity)) return null;
    result.push({ equipmentId: item.equipmentId, quantity: item.quantity });
  }
  return result;
}

// POST /orders body. Unknown props invalid.
export function validateCreateOrderBody(body: unknown): OrderValidationResult<CreateOrderInput> {
  if (!isPlainObject(body) || !hasOnlyKeys(body, CREATE_ORDER_KEYS)) return { ok: false };

  if (!isUuidFormat(body.studioId)) return { ok: false };

  if (typeof body.startsAt !== 'string') return { ok: false };
  const startsAt = parseIsoDateTimeWithOffset(body.startsAt);
  if (startsAt === null) return { ok: false };

  const durationHours = body.durationHours;
  if (!isValidDurationHours(durationHours)) return { ok: false };

  let equipment: EquipmentRequest[] = [];
  if (body.equipment !== undefined) {
    const parsed = parseEquipmentList(body.equipment);
    if (parsed === null) return { ok: false };
    equipment = parsed;
  }

  return {
    ok: true,
    value: {
      studioId: body.studioId,
      startsAt,
      durationHours,
      equipment: mergeEquipmentRequests(equipment),
    },
  };
}

// Control chars (C0/C1 + DEL); only printable characters are allowed.
function hasControlChars(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) return true;
  }
  return false;
}

// `Idempotency-Key` header. Single non-empty value; length 1..200; printable
// only (no control chars). Repeated/array headers are invalid. Returns the
// key string, or null when invalid/missing.
export function validateIdempotencyKey(header: unknown): string | null {
  if (typeof header !== 'string') return null; // missing or repeated (string[])
  if (header.length < 1 || header.length > IDEMPOTENCY_KEY_MAX_LENGTH) return null;
  if (header.trim().length === 0) return null; // non-empty (not only whitespace)
  if (hasControlChars(header)) return null;
  return header;
}
