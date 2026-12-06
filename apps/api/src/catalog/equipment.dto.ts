// A5 (MVP H2) manual DTO validation for equipment create/update.
// Same pattern as apps/api/src/auth/register-customer.dto.ts:
// returns { ok: true, value } or { ok: false }. Unknown properties are invalid.
// PATCH semantics: every field optional, but at least one known field present.

export type EquipmentStatus = 'ACTIVE' | 'INACTIVE';

export interface EquipmentCreateInput {
  name: string; // non-empty, max 200
  totalQuantity: number; // integer >= 1
  rate: bigint; // integer >= 0; converted to BigInt
  status: EquipmentStatus; // default ACTIVE
  rentalPriceMethod?: string; // max 50
}

export type EquipmentUpdateInput = Partial<EquipmentCreateInput>;

export type EquipmentValidationResult<T> = { ok: true; value: T } | { ok: false };

export const EQUIPMENT_MAX_NAME_LENGTH = 200;
export const EQUIPMENT_MAX_RENTAL_PRICE_METHOD_LENGTH = 50;

const EQUIPMENT_KEYS = ['name', 'totalQuantity', 'rate', 'status', 'rentalPriceMethod'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function parseEquipmentStatus(value: unknown): EquipmentStatus | null {
  return value === 'ACTIVE' || value === 'INACTIVE' ? value : null;
}

function isValidName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= EQUIPMENT_MAX_NAME_LENGTH;
}

function parseTotalQuantity(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) return null;
  return value;
}

// rate: integer >= 0; convert to BigInt.
function parseRate(value: unknown): bigint | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
  return BigInt(value);
}

export function validateEquipmentCreate(input: unknown): EquipmentValidationResult<EquipmentCreateInput> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, EQUIPMENT_KEYS)) return { ok: false };

  const { name, totalQuantity, rate, status, rentalPriceMethod } = input;

  if (!isValidName(name)) return { ok: false };

  const parsedQuantity = parseTotalQuantity(totalQuantity);
  if (parsedQuantity === null) return { ok: false };

  const parsedRate = parseRate(rate);
  if (parsedRate === null) return { ok: false };

  let parsedStatus: EquipmentStatus = 'ACTIVE';
  if (status !== undefined) {
    const s = parseEquipmentStatus(status);
    if (s === null) return { ok: false };
    parsedStatus = s;
  }

  let parsedRentalPriceMethod: string | undefined;
  if (rentalPriceMethod !== undefined) {
    if (typeof rentalPriceMethod !== 'string' || rentalPriceMethod.length > EQUIPMENT_MAX_RENTAL_PRICE_METHOD_LENGTH) {
      return { ok: false };
    }
    parsedRentalPriceMethod = rentalPriceMethod;
  }

  const value: EquipmentCreateInput = {
    name,
    totalQuantity: parsedQuantity,
    rate: parsedRate,
    status: parsedStatus,
  };
  if (parsedRentalPriceMethod !== undefined) value.rentalPriceMethod = parsedRentalPriceMethod;

  return { ok: true, value };
}

export function validateEquipmentUpdate(input: unknown): EquipmentValidationResult<EquipmentUpdateInput> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, EQUIPMENT_KEYS)) return { ok: false };

  const keys = Object.keys(input).filter((key) => (EQUIPMENT_KEYS as readonly string[]).includes(key));
  if (keys.length === 0) return { ok: false }; // at least one present

  const value: EquipmentUpdateInput = {};

  if ('name' in input) {
    if (!isValidName(input.name)) return { ok: false };
    value.name = input.name;
  }

  if ('totalQuantity' in input) {
    const parsedQuantity = parseTotalQuantity(input.totalQuantity);
    if (parsedQuantity === null) return { ok: false };
    value.totalQuantity = parsedQuantity;
  }

  if ('rate' in input) {
    const parsedRate = parseRate(input.rate);
    if (parsedRate === null) return { ok: false };
    value.rate = parsedRate;
  }

  if ('status' in input) {
    const s = parseEquipmentStatus(input.status);
    if (s === null) return { ok: false };
    value.status = s;
  }

  if ('rentalPriceMethod' in input) {
    if (
      typeof input.rentalPriceMethod !== 'string' ||
      input.rentalPriceMethod.length > EQUIPMENT_MAX_RENTAL_PRICE_METHOD_LENGTH
    ) {
      return { ok: false };
    }
    value.rentalPriceMethod = input.rentalPriceMethod;
  }

  return { ok: true, value };
}
