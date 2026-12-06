// A7 (MVP H4): atomic booking. One Order = one studio; PENDING_PAYMENT with a
// configurable DP deadline; price snapshot + HELD reservations; idempotency.
// Money BigInt internally, string in JSON. `prisma.$transaction` + DB
// constraints guarantee one winner under concurrency; races retry once /
// replay stored idempotent response. `expireOverdueOrders` flips overdue
// PENDING_PAYMENT -> EXPIRED + reservations -> EXPIRED (no scheduler).
import { Inject, Injectable, Optional } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { AvailabilityService, CLOCK, Clock, mergeEquipmentRequests } from '../availability/availability.service';
import { EquipmentRequest } from '../availability/availability.dto';
import { isUuidFormat } from '../availability/time';
import {
  ComputeQuoteEquipment,
  CURRENCY,
  EQUIPMENT_RATE_NOT_CONFIGURED,
  PricingService,
  readDpFixedAmount,
  STUDIO_RATE_NOT_CONFIGURED,
} from '../pricing/pricing.service';
import { HttpError } from '../common/http-error';
import { CreateOrderInput } from './orders.dto';

export const ORDER_ENDPOINT = 'POST /orders';
// F3 (H8 follow-up): idempotency keys are namespaced per endpoint; the same
// Idempotency-Key on POST /orders vs POST /assisted/orders must never
// cross-replay. `createOrder` receives the endpoint/namespace (default
// ORDER_ENDPOINT); `AssistedOrdersController` passes 'POST /assisted/orders'.
export const ASSISTED_ORDER_ENDPOINT = 'POST /assisted/orders';
export const DEFAULT_DP_DEADLINE_MINUTES = 30;
export const DP_DEADLINE_CONFIG_INVALID = 'DP_DEADLINE_CONFIG_INVALID';

export const ORDER_STATUS_PENDING_PAYMENT = 'PENDING_PAYMENT';
export const ORDER_STATUS_EXPIRED = 'EXPIRED';
export const ORDER_CHANNEL_ONLINE = 'ONLINE';

export interface OrderResponseLine {
  lineType: string;
  sourceId: string | null;
  description: string | null;
  quantity: number;
  unitPrice: string;
  lineAmount: string;
}

export interface OrderResponse {
  orderId: string;
  childBookingId: string;
  status: string;
  submittedAt: string;
  dpDeadlineAt: string;
  currency: string;
  totalAmount: string;
  dpAmount: string;
  lines: OrderResponseLine[];
}

export interface CreateOrderResult {
  status: number;
  body: OrderResponse;
}

// A8 (MVP H5): order read model for GET /orders/:id.
export interface OrderPaymentReadModel {
  providerRef?: string;
  status?: string;
  checkoutUrl?: string;
}

export interface OrderReadModel {
  orderId: string;
  customerId: string;
  status: string;
  submittedAt: string | null;
  dpDeadlineAt: string | null;
  currency: string;
  totalAmount: string;
  dpAmount: string;
  payment: OrderPaymentReadModel | null;
}

// Internal markers for DB race translation (outer loop maps to HttpError).
class OrderPendingRace extends Error {}
class StudioConflictRace extends Error {}
class IdempotencyConcurrent extends Error {}

const SERIALIZATION_MAX_RETRIES = 1; // retry once, then 409 CONFLICT
const IDEMPOTENT_REREAD_RETRIES = 5;

// --- canonical JSON (stable key order) for request hashing ------------------

function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'null';
  if (typeof value === 'number') return Number.isFinite(value) ? JSON.stringify(value) : 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'string') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`).join(',')}}`;
  }
  return 'null';
}

function canonicalOrderInput(input: CreateOrderInput): string {
  // Canonical JSON of the validated input; stable KEY order. Equipment is the
  // merged list from `mergeEquipmentRequests` (array order preserved).
  const equipment: EquipmentRequest[] = input.equipment ?? [];
  return canonicalJson({
    studioId: input.studioId,
    startsAt: input.startsAt.toISOString(),
    durationHours: input.durationHours,
    equipment: equipment.map((e) => ({ equipmentId: e.equipmentId, quantity: e.quantity })),
  });
}

export function requestHashFor(input: CreateOrderInput): string {
  return createHash('sha256').update(canonicalOrderInput(input)).digest('hex');
}

// --- error introspection (raw pg + Prisma-wrapped) --------------------------

function errText(err: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  const walk = (v: unknown): void => {
    if (v === null || v === undefined) return;
    if (typeof v === 'string') { parts.push(v); return; }
    if (typeof v === 'number' || typeof v === 'boolean') { parts.push(String(v)); return; }
    if (seen.has(v)) return;
    seen.add(v);
    if (v instanceof Error) {
      parts.push(v.message);
      const anyErr = v as unknown as { code?: unknown; meta?: unknown; cause?: unknown };
      if (anyErr.code !== undefined) walk(anyErr.code);
      walk(anyErr.meta);
      walk(anyErr.cause);
      return;
    }
    if (Array.isArray(v)) { for (const item of v) walk(item); return; }
    if (typeof v === 'object') {
      for (const key of Object.keys(v as Record<string, unknown>)) {
        parts.push(key);
        walk((v as Record<string, unknown>)[key]);
      }
    }
  };
  walk(err);
  return parts.join('\n');
}

function isUniqueViolation(err: unknown): boolean {
  const text = errText(err);
  return text.includes('23505') || text.includes('P2002') || text.toLowerCase().includes('unique constraint');
}

function isExclusionViolation(err: unknown): boolean {
  return errText(err).includes('23P01');
}

function isSerializationFailure(err: unknown): boolean {
  const text = errText(err);
  return (
    text.includes('P2034') ||
    text.includes('40001') ||
    text.includes('40P01') ||
    text.toLowerCase().includes('deadlock') ||
    text.toLowerCase().includes('could not serialize')
  );
}

// --- DP deadline config -----------------------------------------------------

export function readDpDeadlineMinutes(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.DP_DEADLINE_MINUTES;
  const invalid = (): never => {
    throw new HttpError(500, DP_DEADLINE_CONFIG_INVALID, 'DP_DEADLINE_MINUTES must be an integer greater than 0.');
  };
  if (raw === undefined) return DEFAULT_DP_DEADLINE_MINUTES;
  if (typeof raw === 'string' && raw.trim().length === 0) invalid();
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) invalid();
  return parsed;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly availability: AvailabilityService,
    private readonly pricing: PricingService,
    @Optional() @Inject(CLOCK) private readonly clock?: Clock,
  ) {}

  protected now(): Date {
    return this.clock ? this.clock() : new Date();
  }

  // `this.availability` / `this.pricing` are injected (constructor contract);
  // order availability runs on `new AvailabilityService(tx)` and pricing uses
  // the pure `PricingService.computeQuote`, both on the atomic transaction.
  async createOrder(
    customerId: string,
    idempotencyKey: string,
    input: CreateOrderInput,
    endpoint: string = ORDER_ENDPOINT,
  ): Promise<CreateOrderResult> {
    const requestHash = requestHashFor(input);
    const deadlineMinutes = readDpDeadlineMinutes();
    const dpFixedAmount = readDpFixedAmount();
    const now = this.now();

    let serializationRetries = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        return await this.runOnce(customerId, idempotencyKey, input, requestHash, now, deadlineMinutes, dpFixedAmount, endpoint);
      } catch (err) {
        // F1: on any unique violation in this flow, re-read idempotency_keys by
        // (user_id, endpoint, key) FIRST; concurrent same key + same body replays
        // stored {status, body} before mapping any order/slot/idempotency race.
        const isUniqueRace =
          err instanceof IdempotencyConcurrent ||
          err instanceof OrderPendingRace ||
          err instanceof StudioConflictRace ||
          isUniqueViolation(err) ||
          isUniqueViolationOrder(err) ||
          isUniqueViolationIdempotency(err);
        const isOrderOrSlotConflict =
          (err instanceof HttpError && (err.code === 'ORDER_PENDING_EXISTS' || err.code === 'SLOT_UNAVAILABLE')) ||
          isExclusionViolation(err);
        if (isUniqueRace || isOrderOrSlotConflict) {
          const replay = await this.findReplay(customerId, idempotencyKey, requestHash, endpoint);
          if (replay) return replay;
        }

        // Concurrent same key: re-read stored row, retry a few times if not visible.
        if (err instanceof IdempotencyConcurrent || isUniqueViolationIdempotency(err)) {
          return this.replayStoredOrThrow(customerId, idempotencyKey, requestHash, endpoint);
        }
        // `ORDER_PENDING_EXISTS` from pre-check: rethrow after idempotency re-read.
        if (err instanceof HttpError && err.code === 'ORDER_PENDING_EXISTS') throw err;
        // One pending order per customer race backstop.
        if (err instanceof OrderPendingRace || isUniqueViolationOrder(err)) {
          const existing = await this.prisma.order.findFirst({
            where: { customerId, status: ORDER_STATUS_PENDING_PAYMENT },
            select: { id: true },
          });
          throw new HttpError(409, 'ORDER_PENDING_EXISTS', 'A pending-payment order already exists.', {
            orderId: existing?.id ?? null,
          });
        }
        // `SLOT_UNAVAILABLE` from pre-check: rethrow after idempotency re-read.
        if (err instanceof HttpError && err.code === 'SLOT_UNAVAILABLE') throw err;
        // Studio EXCLUDE race backstop.
        if (err instanceof StudioConflictRace || isExclusionViolation(err)) {
          throw new HttpError(409, 'SLOT_UNAVAILABLE', 'Requested slot is unavailable.', { reasons: ['STUDIO_CONFLICT'] });
        }
        // Prisma P2034 / deadlock / serialization: retry once, then 409 CONFLICT.
        if (isSerializationFailure(err)) {
          if (serializationRetries < SERIALIZATION_MAX_RETRIES) {
            serializationRetries += 1;
            continue;
          }
          throw new HttpError(409, 'CONFLICT', 'The request conflicted with concurrent activity.');
        }
        throw err;
      }
    }
  }

  // Re-read stored idempotency row; same hash -> replay, different -> 422,
  // retry a few times if not yet visible; null if no row. F1.
  private async findReplay(customerId: string, idempotencyKey: string, requestHash: string, endpoint: string = ORDER_ENDPOINT): Promise<CreateOrderResult | null> {
    for (let attempt = 0; attempt < IDEMPOTENT_REREAD_RETRIES; attempt += 1) {
      const stored = await this.prisma.idempotencyKey.findUnique({
        where: { userId_endpoint_key: { userId: customerId, endpoint, key: idempotencyKey } },
      });
      if (stored) {
        if (stored.requestHash !== requestHash) {
          throw new HttpError(422, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency key was reused with a different request body.');
        }
        return { status: stored.responseStatus, body: stored.responseBody as unknown as OrderResponse };
      }
      // not yet visible; brief wait then retry
      if (attempt < IDEMPOTENT_REREAD_RETRIES - 1) await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return null;
  }

  private async replayStoredOrThrow(
    customerId: string,
    idempotencyKey: string,
    requestHash: string,
    endpoint: string = ORDER_ENDPOINT,
  ): Promise<CreateOrderResult> {
    const replay = await this.findReplay(customerId, idempotencyKey, requestHash, endpoint);
    if (replay) return replay;
    throw new HttpError(409, 'CONFLICT', 'Concurrent request with the same idempotency key is still in progress.');
  }

  private async runOnce(
    customerId: string,
    idempotencyKey: string,
    input: CreateOrderInput,
    requestHash: string,
    now: Date,
    deadlineMinutes: number,
    dpFixedAmount: bigint,
    endpoint: string = ORDER_ENDPOINT,
  ): Promise<CreateOrderResult> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Idempotency replay.
      const existingKey = await tx.idempotencyKey.findUnique({
        where: { userId_endpoint_key: { userId: customerId, endpoint, key: idempotencyKey } },
      });
      if (existingKey) {
        if (existingKey.requestHash !== requestHash) {
          throw new HttpError(422, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency key was reused with a different request body.');
        }
        return { status: existingKey.responseStatus, body: existingKey.responseBody as unknown as OrderResponse };
      }

      const { studioId, startsAt, durationHours } = input;
      const mergedEquipment = mergeEquipmentRequests(input.equipment ?? []);
      const endsAt = new Date(startsAt.getTime() + durationHours * 3_600_000);

      // 2. Lock equipment rows in id order (serialize equipment stock checks).
      const equipmentIds = mergedEquipment.map((e) => e.equipmentId).sort();
      if (equipmentIds.length > 0) {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM equipment WHERE id = ANY(${equipmentIds}::uuid[]) ORDER BY id FOR UPDATE`,
        );
      }

      // 3. Availability on the transaction (same rules as H3; 404 -> NotFound).
      // F2: pass the injected clock so availability time == submittedAt `now`.
      const availabilityService = new AvailabilityService(tx, () => now);
      const availability = await availabilityService.checkStudioAvailability({
        studioId,
        startsAt,
        durationHours,
        equipment: mergedEquipment,
      });
      if (!availability.available) {
        throw new HttpError(409, 'SLOT_UNAVAILABLE', 'Requested slot is unavailable.', { reasons: availability.reasons });
      }

      // 4. One pending order per customer.
      const existingPending = await tx.order.findFirst({
        where: { customerId, status: ORDER_STATUS_PENDING_PAYMENT },
        select: { id: true },
      });
      if (existingPending) {
        throw new HttpError(409, 'ORDER_PENDING_EXISTS', 'A pending-payment order already exists.', {
          orderId: existingPending.id,
        });
      }

      // 5. Load studio + equipment rows; compute pricing (pure computeQuote).
      const studio = await tx.studio.findUniqueOrThrow({ where: { id: studioId } });
      if (studio.hourlyRate === null) {
        throw new HttpError(400, STUDIO_RATE_NOT_CONFIGURED, 'Studio hourly rate is not configured.');
      }

      const equipmentRows = equipmentIds.length
        ? await tx.equipment.findMany({ where: { id: { in: equipmentIds } } })
        : [];
      const equipmentById = new Map(equipmentRows.map((row) => [row.id, row]));
      const quoteEquipment: ComputeQuoteEquipment[] = mergedEquipment.map((req) => {
        const row = equipmentById.get(req.equipmentId);
        if (!row || row.rate === null) {
          throw new HttpError(400, EQUIPMENT_RATE_NOT_CONFIGURED, 'Equipment rate is not configured.');
        }
        return { equipmentId: row.id, name: row.name, quantity: req.quantity, rate: row.rate };
      });

      const quote = PricingService.computeQuote({
        studioId,
        studioName: studio.name,
        hourlyRate: studio.hourlyRate,
        durationHours,
        startsAt,
        endsAt,
        equipment: quoteEquipment,
        dpFixedAmount,
        available: true,
        reasons: [],
        currency: CURRENCY,
      });

      // 6. Create order + child booking + price snapshot + lines.
      const dpDeadlineAt = new Date(now.getTime() + deadlineMinutes * 60_000);

      let order;
      try {
        order = await tx.order.create({
          data: {
            customerId,
            channel: ORDER_CHANNEL_ONLINE,
            status: ORDER_STATUS_PENDING_PAYMENT,
            submittedAt: now,
            dpDeadlineAt,
            currency: CURRENCY,
          },
        });
      } catch (e) {
        if (isUniqueViolation(e)) throw new OrderPendingRace();
        throw e;
      }

      const childBooking = await tx.childBooking.create({
        data: {
          orderId: order.id,
          studioId,
          startsAt,
          endsAt,
          durationHours: new Prisma.Decimal(durationHours),
          status: ORDER_STATUS_PENDING_PAYMENT,
        },
      });

      const studioSubtotal = BigInt(quote.studioSubtotal);
      const equipmentSubtotal = BigInt(quote.equipmentSubtotal);
      const totalAmount = BigInt(quote.total);

      const snapshot = await tx.priceSnapshot.create({
        data: {
          childBookingId: childBooking.id,
          snapshotNo: 1,
          studioSubtotal,
          equipmentSubtotal,
          taxAmount: 0n,
          serviceFeeAmount: 0n,
          gatewayFeeAmount: 0n,
          totalAmount,
          currency: CURRENCY,
        },
      });

      if (quote.lines.length > 0) {
        await tx.priceSnapshotLine.createMany({
          data: quote.lines.map((line) => ({
            snapshotId: snapshot.id,
            lineType: line.lineType,
            sourceId: line.sourceId,
            description: line.description,
            quantity: line.quantity,
            unitPrice: BigInt(line.unitPrice),
            lineAmount: BigInt(line.lineAmount),
          })),
        });
      }

      await tx.childBooking.update({
        where: { id: childBooking.id },
        data: { activePriceSnapshotId: snapshot.id },
      });

      // 7. Reservations (STUDIO HELD + one EQUIPMENT per requested equipment).
      const reservationBase = {
        customerId,
        orderId: order.id,
        childBookingId: childBooking.id,
        status: 'HELD' as const,
        startsAt,
        endsAt,
      };
      try {
        await tx.resourceReservation.create({
          data: { ...reservationBase, resourceType: 'STUDIO', studioId, quantity: null },
        });
        if (mergedEquipment.length > 0) {
          await tx.resourceReservation.createMany({
            data: mergedEquipment.map((e) => ({
              ...reservationBase,
              resourceType: 'EQUIPMENT' as const,
              equipmentId: e.equipmentId,
              quantity: e.quantity,
            })),
          });
        }
      } catch (e) {
        if (isExclusionViolation(e)) throw new StudioConflictRace();
        throw e;
      }

      // 8. Response + idempotency store.
      const body: OrderResponse = {
        orderId: order.id,
        childBookingId: childBooking.id,
        status: ORDER_STATUS_PENDING_PAYMENT,
        submittedAt: now.toISOString(),
        dpDeadlineAt: dpDeadlineAt.toISOString(),
        currency: CURRENCY,
        totalAmount: quote.total,
        dpAmount: quote.dpAmount,
        lines: quote.lines.map((line) => ({
          lineType: line.lineType,
          sourceId: line.sourceId,
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineAmount: line.lineAmount,
        })),
      };

      try {
        await tx.idempotencyKey.create({
          data: {
            userId: customerId,
            endpoint,
            key: idempotencyKey,
            requestHash,
            responseStatus: 201,
            responseBody: body as unknown as Prisma.InputJsonValue,
          },
        });
      } catch (e) {
        if (isUniqueViolation(e)) throw new IdempotencyConcurrent();
        throw e;
      }

      // 9. status 201.
      return { status: 201, body };
    });
  }

  // A8 (MVP H5): lazy per-order expiry. Overdue PENDING_PAYMENT order + child
  // -> EXPIRED, HELD reservations -> EXPIRED. `FOR UPDATE SKIP LOCKED`.
  // Returns true when this call flipped the order. Reused by read path/initiate.
  async expireOverdueOrder(orderId: string, now: Date = this.now()): Promise<boolean> {
    if (!orderId || typeof orderId !== 'string') return false;
    // malformed uuid must not reach the DB
    if (!isUuidFormat(orderId)) return false;
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT id FROM orders WHERE id = ${orderId}::uuid AND status = 'PENDING_PAYMENT' AND dp_deadline_at <= ${now} ORDER BY id FOR UPDATE SKIP LOCKED`,
      );
      if (rows.length === 0) return false;
      await expireOrderWithinTx(tx, rows[0].id);
      return true;
    });
  }

  // A8 (MVP H5): order read model for GET /orders/:id (lazy expiry applied by
  // caller). Payment reflects the latest payment attempt, or null.
  async getOrderReadModel(orderId: string): Promise<OrderReadModel | null> {
    if (!isUuidFormat(orderId)) return null;
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return null;
    const child = await this.prisma.childBooking.findFirst({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
    });
    let totalAmount = 0n;
    if (child?.activePriceSnapshotId) {
      const snapshot = await this.prisma.priceSnapshot.findUnique({ where: { id: child.activePriceSnapshotId } });
      totalAmount = snapshot?.totalAmount ?? 0n;
    }
    const dpFixedAmount = readDpFixedAmount();
    const dpAmount = dpFixedAmount < totalAmount ? dpFixedAmount : totalAmount;
    const attempt = await this.prisma.paymentAttempt.findFirst({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
    return {
      orderId: order.id,
      customerId: order.customerId,
      status: order.status,
      submittedAt: order.submittedAt ? order.submittedAt.toISOString() : null,
      dpDeadlineAt: order.dpDeadlineAt ? order.dpDeadlineAt.toISOString() : null,
      currency: order.currency,
      totalAmount: totalAmount.toString(),
      dpAmount: dpAmount.toString(),
      payment: attempt
        ? { providerRef: attempt.providerRef, status: attempt.status, checkoutUrl: attempt.checkoutUrl }
        : null,
    };
  }

  // Flip overdue PENDING_PAYMENT orders -> EXPIRED in one transaction.
  async expireOverdueOrders(now: Date = this.now()): Promise<{ expiredOrders: number }> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT id FROM orders WHERE status = 'PENDING_PAYMENT' AND dp_deadline_at <= ${now} ORDER BY id FOR UPDATE SKIP LOCKED`,
      );
      const ids = rows.map((r) => r.id);
      if (ids.length === 0) return { expiredOrders: 0 };

      await tx.order.updateMany({
        where: { id: { in: ids }, status: ORDER_STATUS_PENDING_PAYMENT },
        data: { status: ORDER_STATUS_EXPIRED },
      });
      await tx.childBooking.updateMany({
        where: { orderId: { in: ids } },
        data: { status: ORDER_STATUS_EXPIRED },
      });
      await tx.resourceReservation.updateMany({
        where: { orderId: { in: ids }, status: 'HELD' },
        data: { status: 'EXPIRED' },
      });

      return { expiredOrders: ids.length };
    });
  }
}

function isUniqueViolationOrder(err: unknown): boolean {
  if (!isUniqueViolation(err)) return false;
  const text = errText(err);
  return text.includes('orders_one_pending_payment_per_customer') || text.includes('"Order"') || text.includes('Order');
}

function isUniqueViolationIdempotency(err: unknown): boolean {
  if (!isUniqueViolation(err)) return false;
  const text = errText(err);
  return text.includes('idempotency_keys_user_endpoint_key_key') || text.includes('IdempotencyKey');
}

// A8 (MVP H5): expire one order inside an existing transaction (order already locked).
export async function expireOrderWithinTx(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await tx.order.updateMany({ where: { id: orderId, status: ORDER_STATUS_PENDING_PAYMENT }, data: { status: ORDER_STATUS_EXPIRED } });
  await tx.childBooking.updateMany({ where: { orderId }, data: { status: ORDER_STATUS_EXPIRED } });
  await tx.resourceReservation.updateMany({ where: { orderId, status: 'HELD' }, data: { status: 'EXPIRED' } });
}

