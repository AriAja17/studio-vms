// B3 (MVP H8) schedule blocks DTO. Manual validation; unknown props invalid.
import { isUuidFormat, parseIsoDateTimeWithOffset } from '../availability/time';

export type BlockValidationResult<T> = { ok: true; value: T } | { ok: false };

export interface StudioBlockCreate {
  studioId: string;
  startsAt: Date;
  endsAt: Date;
  reason?: string;
}

export interface EquipmentBlockCreate {
  equipmentId: string;
  quantity: number;
  startsAt: Date;
  endsAt: Date;
  reason?: string;
}

const STUDIO_BLOCK_KEYS = ['studioId', 'startsAt', 'endsAt', 'reason'] as const;
const EQUIPMENT_BLOCK_KEYS = ['equipmentId', 'quantity', 'startsAt', 'endsAt', 'reason'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function parseRange(startsRaw: unknown, endsRaw: unknown): { startsAt: Date; endsAt: Date } | null {
  if (typeof startsRaw !== 'string' || typeof endsRaw !== 'string') return null;
  const startsAt = parseIsoDateTimeWithOffset(startsRaw);
  const endsAt = parseIsoDateTimeWithOffset(endsRaw);
  if (startsAt === null || endsAt === null) return null;
  if (startsAt.getTime() >= endsAt.getTime()) return null; // CHECK starts_at < ends_at
  return { startsAt, endsAt };
}

function parseReason(raw: unknown): string | undefined | null {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return null;
  return raw;
}

export function validateStudioBlockCreate(body: unknown): BlockValidationResult<StudioBlockCreate> {
  if (!isPlainObject(body) || !hasOnlyKeys(body, STUDIO_BLOCK_KEYS)) return { ok: false };
  if (!isUuidFormat(body.studioId)) return { ok: false };
  const range = parseRange(body.startsAt, body.endsAt);
  if (range === null) return { ok: false };
  const reason = parseReason(body.reason);
  if (reason === null) return { ok: false };
  return { ok: true, value: { studioId: body.studioId, ...range, ...(reason !== undefined ? { reason } : {}) } };
}

export function validateEquipmentBlockCreate(body: unknown): BlockValidationResult<EquipmentBlockCreate> {
  if (!isPlainObject(body) || !hasOnlyKeys(body, EQUIPMENT_BLOCK_KEYS)) return { ok: false };
  if (!isUuidFormat(body.equipmentId)) return { ok: false };
  if (typeof body.quantity !== 'number' || !Number.isSafeInteger(body.quantity) || body.quantity <= 0) return { ok: false };
  const range = parseRange(body.startsAt, body.endsAt);
  if (range === null) return { ok: false };
  const reason = parseReason(body.reason);
  if (reason === null) return { ok: false };
  return { ok: true, value: { equipmentId: body.equipmentId, quantity: body.quantity, ...range, ...(reason !== undefined ? { reason } : {}) } };
}
