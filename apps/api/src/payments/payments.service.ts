// A8 (MVP H5): DP payment via PaymentGateway + signed webhook.
// Money BigInt internally, string in JSON. Transactions lock order/attempt rows;
// webhook event dedupe by (provider, event_id); on-time success confirms
// order/child/reservations; late success -> MANUAL_ACTION_REQUIRED + expiry,
// never confirm. Webhook secret from ENV only, never persisted.
import { Inject, Injectable, Optional } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { CLOCK, Clock } from '../availability/availability.service';
import { isUuidFormat } from '../availability/time';
import { HttpError } from '../common/http-error';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { CURRENCY, readDpFixedAmount } from '../pricing/pricing.service';
import { expireOrderWithinTx, OrdersService, ORDER_STATUS_PENDING_PAYMENT } from '../orders/orders.service';
import {
  INVALID_SIGNATURE,
  INVALID_WEBHOOK_PAYLOAD,
  InvalidWebhookPayloadError,
  PAYMENT_GATEWAY,
  PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED,
  PaymentEvent,
  PaymentGateway,
} from './payment-gateway';

export const PAYMENT_ATTEMPT_INITIATED = 'INITIATED';
export const PAYMENT_ATTEMPT_SUCCEEDED = 'SUCCEEDED';
export const PAYMENT_ATTEMPT_FAILED = 'FAILED';
export const PAYMENT_ATTEMPT_MANUAL_ACTION_REQUIRED = 'MANUAL_ACTION_REQUIRED';

export const ORDER_STATUS_CONFIRMED = 'CONFIRMED';
export const CHILD_BOOKING_CONFIRMED = 'CONFIRMED';

const TERMINAL_ATTEMPT_STATUSES = new Set([
  PAYMENT_ATTEMPT_SUCCEEDED,
  PAYMENT_ATTEMPT_FAILED,
  PAYMENT_ATTEMPT_MANUAL_ACTION_REQUIRED,
]);

const NOT_FOUND = 'NOT_FOUND';
const ORDER_NOT_PAYABLE = 'ORDER_NOT_PAYABLE';
const ORDER_EXPIRED = 'ORDER_EXPIRED';
const AMOUNT_MISMATCH = 'AMOUNT_MISMATCH';

export interface InitiatePaymentResult {
  paymentId: string;
  providerRef: string;
  checkoutUrl: string;
  amount: string;
  expiresAt: string;
  dpDeadlineAt: string;
}

export type WebhookResult =
  | { status: 'duplicate' }
  | { status: 'already_processed' }
  | { status: 'confirmed' }
  | { status: 'failed' }
  | { status: 'manual_action_required' };

interface OrderRow {
  id: string;
  customer_id: string;
  status: string;
  dp_deadline_at: Date | null;
  currency: string;
}

interface PaymentAttemptRow {
  id: string;
  order_id: string;
  provider: string;
  provider_ref: string;
  amount: bigint | string | number;
  status: string;
  checkout_url: string;
  created_at: Date;
  paid_at: Date | null;
  expires_at: Date;
}

type WebhookOutcome =
  | { kind: 'duplicate' }
  | { kind: 'not_found' }
  | { kind: 'already_processed' }
  | { kind: 'confirmed' }
  | { kind: 'failed' }
  | { kind: 'manual_action_required' }
  | { kind: 'amount_mismatch' };

function notFound(): HttpError {
  return new HttpError(404, NOT_FOUND, 'Order not found.');
}

function toBigIntAmount(value: bigint | string | number): bigint {
  return typeof value === 'bigint' ? value : BigInt(value);
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Optional() @Inject(CLOCK) private readonly clock?: Clock,
    @Optional() private readonly orders?: OrdersService,
  ) {}

  protected now(): Date {
    return this.clock ? this.clock() : new Date();
  }

  // A8 (MVP H5): reused lazy per-order expiry helper (read path / initiate / callers).
  async expireOverdueOrder(orderId: string, now: Date = this.now()): Promise<boolean> {
    if (this.orders) return this.orders.expireOverdueOrder(orderId, now);
    // local expiry fallback (no OrdersService injected)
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

  // POST /orders/:id/payments/initiate
  async initiate(orderId: string, customerId: string): Promise<InitiatePaymentResult> {
    if (!isUuidFormat(orderId) || !isUuidFormat(customerId)) throw notFound();
    const now = this.now();
    const dpFixedAmount = readDpFixedAmount();

    const outcome = await this.prisma.$transaction(async (tx) => {
      // Lock the order row; customer scoping inside the lock.
      const orderRows = await tx.$queryRaw<OrderRow[]>(
        Prisma.sql`SELECT id, customer_id, status, dp_deadline_at, currency FROM orders WHERE id = ${orderId}::uuid AND customer_id = ${customerId}::uuid FOR UPDATE`,
      );
      const order = orderRows[0];
      if (!order) throw notFound();

      if (order.status !== ORDER_STATUS_PENDING_PAYMENT) {
        throw new HttpError(409, ORDER_NOT_PAYABLE, 'Order is not payable.');
      }

      const dpDeadlineAt = order.dp_deadline_at;
      if (dpDeadlineAt === null || dpDeadlineAt.getTime() <= now.getTime()) {
        // Overdue: expire inside this transaction, then 409 ORDER_EXPIRED.
        await expireOrderWithinTx(tx, order.id);
        return { kind: 'expired' as const };
      }

      // Reuse an existing non-expired INITIATED attempt.
      const existing = await tx.paymentAttempt.findFirst({
        where: {
          orderId: order.id,
          status: PAYMENT_ATTEMPT_INITIATED,
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        return {
          kind: 'ok' as const,
          value: {
            paymentId: existing.id,
            providerRef: existing.providerRef,
            checkoutUrl: existing.checkoutUrl,
            amount: existing.amount.toString(),
            expiresAt: existing.expiresAt.toISOString(),
            dpDeadlineAt: dpDeadlineAt.toISOString(),
          },
        };
      }

      // dpAmount = min(DP_FIXED_AMOUNT, total_amount) from active price snapshot.
      const child = await tx.childBooking.findFirst({
        where: { orderId: order.id },
        orderBy: { createdAt: 'asc' },
        select: { activePriceSnapshotId: true },
      });
      let totalAmount = 0n;
      if (child?.activePriceSnapshotId) {
        const snapshot = await tx.priceSnapshot.findUnique({
          where: { id: child.activePriceSnapshotId },
          select: { totalAmount: true },
        });
        totalAmount = snapshot?.totalAmount ?? 0n;
      }
      const dpAmount = dpFixedAmount < totalAmount ? dpFixedAmount : totalAmount;

      const checkout = await this.gateway.createCheckout({
        orderId: order.id,
        amount: dpAmount,
        currency: order.currency ?? CURRENCY,
        expiresAt: dpDeadlineAt,
      });

      const attempt = await tx.paymentAttempt.create({
        data: {
          orderId: order.id,
          provider: this.gateway.provider,
          providerRef: checkout.providerRef,
          amount: dpAmount,
          status: PAYMENT_ATTEMPT_INITIATED,
          checkoutUrl: checkout.checkoutUrl,
          expiresAt: dpDeadlineAt,
        },
      });

      return {
        kind: 'ok' as const,
        value: {
          paymentId: attempt.id,
          providerRef: attempt.providerRef,
          checkoutUrl: attempt.checkoutUrl,
          amount: attempt.amount.toString(),
          expiresAt: attempt.expiresAt.toISOString(),
          dpDeadlineAt: dpDeadlineAt.toISOString(),
        },
      };
    });

    if (outcome.kind === 'expired') {
      throw new HttpError(409, ORDER_EXPIRED, 'Order DP deadline has passed.');
    }
    return outcome.value;
  }

  // POST /webhooks/payments (public). rawBody = raw request bytes.
  async handleWebhook(rawBody: Buffer, signature?: string): Promise<WebhookResult> {
    const event = this.verifyWebhook(rawBody, signature);
    const payloadHash = createHash('sha256').update(rawBody).digest('hex');

    const outcome = await this.prisma.$transaction(async (tx) => this.processEvent(tx, event, payloadHash));

    switch (outcome.kind) {
      case 'duplicate':
        return { status: 'duplicate' };
      case 'already_processed':
        return { status: 'already_processed' };
      case 'confirmed':
        return { status: 'confirmed' };
      case 'failed':
        return { status: 'failed' };
      case 'manual_action_required':
        return { status: 'manual_action_required' };
      case 'not_found':
        // Event row remains recorded; no attempt side effects.
        throw new HttpError(404, NOT_FOUND, 'Payment attempt not found.');
      case 'amount_mismatch':
        // Event row remains recorded; attempt stays INITIATED; no confirm.
        throw new HttpError(422, AMOUNT_MISMATCH, 'Event amount does not match payment attempt.');
    }
  }

  private verifyWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent {
    let event: PaymentEvent | null;
    try {
      event = this.gateway.verifyWebhook(rawBody, signature);
    } catch (err) {
      throw mapGatewayError(err);
    }
    if (event === null) throw new HttpError(401, INVALID_SIGNATURE, 'Invalid webhook signature.');
    return event;
  }

  private async processEvent(tx: Prisma.TransactionClient, event: PaymentEvent, payloadHash: string): Promise<WebhookOutcome> {
    const provider = event.provider;
    // 1. Record event; unique (provider, event_id) -> duplicate, no side effects.
    const inserted = await tx.paymentEvent.createMany({
      data: [{ provider, eventId: event.eventId, payloadHash }],
      skipDuplicates: true,
    });
    if (inserted.count === 0) return { kind: 'duplicate' };

    // 2. Find attempt by provider_ref; lock FOR UPDATE.
    const attemptRows = await tx.$queryRaw<PaymentAttemptRow[]>(
      Prisma.sql`SELECT id, order_id, provider, provider_ref, amount, status, checkout_url, created_at, paid_at, expires_at FROM payment_attempts WHERE provider_ref = ${event.providerRef} FOR UPDATE`,
    );
    const attempt = attemptRows[0];
    // Not found -> 404 NOT_FOUND; event row still recorded (returned, not thrown inside tx).
    if (!attempt) return { kind: 'not_found' };

    // 3. Already terminal -> no double effects.
    if (TERMINAL_ATTEMPT_STATUSES.has(attempt.status)) return { kind: 'already_processed' };

    // 4. FAILED event -> attempt FAILED; order unchanged.
    if (event.status === 'FAILED') {
      await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: PAYMENT_ATTEMPT_FAILED } });
      return { kind: 'failed' };
    }

    // 5. SUCCEEDED. Amount mismatch -> no confirm; attempt stays INITIATED; event recorded.
    if (event.amount !== toBigIntAmount(attempt.amount)) return { kind: 'amount_mismatch' };

    // 6. Lock order.
    const orderRows = await tx.$queryRaw<OrderRow[]>(
      Prisma.sql`SELECT id, customer_id, status, dp_deadline_at, currency FROM orders WHERE id = ${attempt.order_id}::uuid FOR UPDATE`,
    );
    const order = orderRows[0];
    const now = this.now();
    const onTime =
      !!order &&
      order.status === ORDER_STATUS_PENDING_PAYMENT &&
      order.dp_deadline_at !== null &&
      now.getTime() < order.dp_deadline_at.getTime();

    if (onTime && order) {
      // order CONFIRMED; child CONFIRMED + confirmed_at; HELD -> CONFIRMED; attempt SUCCEEDED + paid_at.
      await tx.order.updateMany({
        where: { id: order.id, status: ORDER_STATUS_PENDING_PAYMENT },
        data: { status: ORDER_STATUS_CONFIRMED },
      });
      await tx.childBooking.updateMany({ where: { orderId: order.id }, data: { status: CHILD_BOOKING_CONFIRMED, confirmedAt: now } });
      await tx.resourceReservation.updateMany({ where: { orderId: order.id, status: 'HELD' }, data: { status: 'CONFIRMED' } });
      await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: { status: PAYMENT_ATTEMPT_SUCCEEDED, paidAt: now },
      });
      return { kind: 'confirmed' };
    }

    // 7. Late success: attempt MANUAL_ACTION_REQUIRED; expire if still PENDING_PAYMENT; NEVER confirm.
    await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: PAYMENT_ATTEMPT_MANUAL_ACTION_REQUIRED } });
    if (order && order.status === ORDER_STATUS_PENDING_PAYMENT) {
      await expireOrderWithinTx(tx, order.id);
    }
    return { kind: 'manual_action_required' };
  }
}

function mapGatewayError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: unknown } | null)?.code;
  if (message === PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED || code === PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED) {
    return new HttpError(500, PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED, 'Payment webhook secret is not configured.');
  }
  if (message === INVALID_WEBHOOK_PAYLOAD || message.startsWith(INVALID_WEBHOOK_PAYLOAD) || code === INVALID_WEBHOOK_PAYLOAD) {
    return new HttpError(400, INVALID_WEBHOOK_PAYLOAD, 'Webhook payload is malformed.');
  }
  if (err instanceof InvalidWebhookPayloadError) {
    return new HttpError(400, INVALID_WEBHOOK_PAYLOAD, 'Webhook payload is malformed.');
  }
  // Unknown gateway error -> 500 (no internals leaked by the error filter).
  return new HttpError(500, 'INTERNAL_ERROR', 'Webhook verification failed.');
}
