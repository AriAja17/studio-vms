// H6 (#6): real BookingsService (not HTTP) — non-owner without permission -> 403.
// Run after `npm run build`: node --test apps/api/test/a9-bookings-service.test.mjs
// Minimal fake Prisma (no DB needed) exercising the real service logic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { BookingsService } = require('../dist/bookings/bookings.service.js');
const { HttpError } = require('../dist/common/http-error.js');

const BOOKING_ID = '11111111-1111-1111-1111-111111111111';
const ORDER_ID = '22222222-2222-2222-2222-222222222222';
const OWNER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OTHER_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const STUDIO_ID = '33333333-3333-3333-3333-333333333333';

function bookingRow(overrides = {}) {
  return {
    id: BOOKING_ID,
    orderId: ORDER_ID,
    studioId: STUDIO_ID,
    startsAt: new Date('2026-12-10T03:00:00.000Z'),
    endsAt: new Date('2026-12-10T05:00:00.000Z'),
    durationHours: '2',
    status: 'CONFIRMED',
    cancelledAt: null,
    cancelNote: null,
    activePriceSnapshotId: null,
    ...overrides,
  };
}

function rawBooking(overrides = {}) {
  const b = bookingRow(overrides);
  return {
    id: b.id,
    order_id: b.orderId,
    studio_id: b.studioId,
    starts_at: b.startsAt,
    ends_at: b.endsAt,
    duration_hours: b.durationHours,
    status: b.status,
    cancelled_at: b.cancelledAt,
    cancel_note: b.cancelNote,
    active_price_snapshot_id: b.activePriceSnapshotId,
  };
}

function makeFakePrisma() {
  const booking = bookingRow();
  const order = { id: ORDER_ID, customerId: OWNER_ID, status: 'CONFIRMED' };
  const calls = { childUpdate: 0, orderUpdate: 0, reservationUpdate: 0 };

  const db = {
    childBooking: {
      findUnique: async () => booking,
      findMany: async () => [booking],
      update: async () => { calls.childUpdate += 1; return booking; },
    },
    order: {
      findUnique: async () => order,
      findMany: async () => [order],
      update: async () => { calls.orderUpdate += 1; return order; },
    },
    studio: { findMany: async () => [{ id: STUDIO_ID, name: 'Studio Melodi' }] },
    priceSnapshot: { findMany: async () => [] },
    resourceReservation: { updateMany: async () => { calls.reservationUpdate += 1; return { count: 0 }; } },
    async $transaction(cb) { return cb(this); },
    async $queryRaw(query, ...rest) {
      const text = (query && query.strings ? query.strings.join(' ') : String(query)) + ' ' + rest.join(' ');
      if (/FROM child_bookings/i.test(text)) return [rawBooking()];
      if (/FROM orders/i.test(text)) return [{ id: ORDER_ID, customer_id: OWNER_ID, status: 'CONFIRMED' }];
      return [];
    },
  };
  return { db, calls, order, booking };
}

test('BookingsService getForViewer: non-owner without permission -> 403', async () => {
  const { db } = makeFakePrisma();
  const service = new BookingsService(db, () => new Date('2026-12-01T00:00:00.000Z'));
  await assert.rejects(
    () => service.getForViewer(BOOKING_ID, { id: OTHER_ID, canReadOperational: false }),
    (err) => err instanceof HttpError && err.status === 403 && err.code === 'FORBIDDEN',
  );
});

test('BookingsService cancel: non-owner without permission -> 403', async () => {
  const { db, calls } = makeFakePrisma();
  const service = new BookingsService(db, () => new Date('2026-12-01T00:00:00.000Z'));
  await assert.rejects(
    () => service.cancel(BOOKING_ID, { id: OTHER_ID, canCancelManage: false }),
    (err) => err instanceof HttpError && err.status === 403 && err.code === 'FORBIDDEN',
  );
  // no mutation happened for a non-owner without permission
  assert.equal(calls.childUpdate, 0);
  assert.equal(calls.orderUpdate, 0);
  assert.equal(calls.reservationUpdate, 0);
});
