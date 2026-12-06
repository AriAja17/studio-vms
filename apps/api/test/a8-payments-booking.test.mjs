// A8 (MVP H5): DP payment + signed webhook + expiry tests (embedded Postgres,
// real Prisma + services + real SimulatedPaymentGateway, test secret in-process).
// Run after `npm run build`: node --test apps/api/test/a8-payments-booking.test.mjs
// Fresh `vms_a8` database; `prisma migrate deploy`.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const { AvailabilityService } = require('../dist/availability/availability.service.js');
const { PricingService } = require('../dist/pricing/pricing.service.js');
const { OrdersService } = require('../dist/orders/orders.service.js');
const { OrdersController } = require('../dist/orders/orders.controller.js');
const { OrderExpiryJob } = require('../dist/orders/order-expiry.job.js');
const { PaymentsService } = require('../dist/payments/payments.service.js');
const { SimulatedPaymentGateway, signSimulatedPayload } = require('../dist/payments/simulated-payment-gateway.js');
const { HttpError } = require('../dist/common/http-error.js');

const A8_DB = 'vms_a8';
const APP_TZ = 'Asia/Jakarta';
const NOW_ISO = '2026-12-06T12:00:00.000Z';
const NOW = new Date(NOW_ISO);

const STUDIO_ID = 'a8a00001-0000-4000-8000-000000000001';
const HOURLY_RATE = 150000n;

// Test secret: generated in-process only; set on process.env inside the test
// process; restored in `after`. Never a real secret; never written to any file.
const TEST_SECRET = 'a8-test-' + randomUUID();

let instance;
let prisma;
let ordersService;
let paymentsService;
let gateway;
let clock = () => new Date(NOW.getTime());
let slotCounter = 0;
let savedSecret;
let hadSavedSecret = false;

function slot() {
  slotCounter += 1;
  // distinct day per order; Mon+; 10:00 local Jakarta (=03:00Z)
  return new Date(Date.UTC(2026, 11, 7 + slotCounter, 3, 0, 0, 0));
}

function urlFor(database) {
  const url = new URL(config().url);
  url.pathname = `/${database}`;
  return url.toString();
}

async function adminClient() {
  const url = new URL(config().url);
  return new pg.Client({ host: '127.0.0.1', port: config().port, user: config().user, password: decodeURIComponent(url.password), database: 'postgres' });
}

async function resetDatabase(database, create) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [database]);
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    if (create) await admin.query(`CREATE DATABASE "${database}"`);
  } finally { await admin.end(); }
}

async function createCustomer(tag) {
  const id = randomUUID();
  await prisma.user.create({ data: { id, fullName: `Customer ${tag}`, email: `${tag}-${id}@example.test`, accountStatus: 'ACTIVE' } });
  return id;
}

// Create a real order + initiate payment; returns context.
async function setupOrder(tag) {
  const customerId = await createCustomer(tag);
  const order = await ordersService.createOrder(customerId, `key-${tag}-${randomUUID()}`, {
    studioId: STUDIO_ID,
    startsAt: slot(),
    durationHours: 2,
    equipment: [],
  });
  const orderId = order.body.orderId;
  const initiated = await paymentsService.initiate(orderId, customerId);
  return { customerId, orderId, order: order.body, initiated };
}

function succeededEvent(providerRef, amount, overrides = {}) {
  return {
    eventId: `evt-${randomUUID()}`,
    providerRef,
    status: 'SUCCEEDED',
    amount: amount.toString(),
    occurredAt: NOW_ISO,
    ...overrides,
  };
}

function signAndSend(event, secret = TEST_SECRET) {
  const raw = JSON.stringify(event);
  const signature = signSimulatedPayload(raw, secret);
  return { raw: Buffer.from(raw, 'utf8'), signature };
}

async function attemptByRef(providerRef) {
  return prisma.paymentAttempt.findUnique({ where: { providerRef } });
}

async function reservationCounts(orderId) {
  const rows = await prisma.resourceReservation.findMany({ where: { orderId } });
  return {
    total: rows.length,
    held: rows.filter((r) => r.status === 'HELD').length,
    confirmed: rows.filter((r) => r.status === 'CONFIRMED').length,
    expired: rows.filter((r) => r.status === 'EXPIRED').length,
  };
}

before(async () => {
  process.env.APP_TIMEZONE = APP_TZ;
  process.env.AVAILABILITY_NOW = NOW_ISO;
  delete process.env.DP_DEADLINE_MINUTES;
  delete process.env.DP_FIXED_AMOUNT;
  hadSavedSecret = Object.prototype.hasOwnProperty.call(process.env, 'PAYMENT_WEBHOOK_SECRET');
  savedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  process.env.PAYMENT_WEBHOOK_SECRET = TEST_SECRET;

  instance = await startPostgres();
  const url = urlFor(A8_DB);
  await resetDatabase(A8_DB, true);
  const out = execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  assert.match(out, /All migrations have been successfully applied/);

  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  await prisma.studio.create({
    data: {
      id: STUDIO_ID, name: 'Studio A8', hourlyRate: HOURLY_RATE, status: 'ACTIVE', startGranularityMinutes: 15,
      operatingHours: { create: Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day,
        opensAt: new Date(Date.UTC(1970, 0, 1, 0, 0, 0)),
        closesAt: new Date(Date.UTC(1970, 0, 1, 23, 59, 0)),
      })) },
    },
  });

  const availability = new AvailabilityService(prisma, () => new Date(NOW.getTime()));
  const pricing = new PricingService(prisma, availability);
  ordersService = new OrdersService(prisma, availability, pricing, () => clock());
  gateway = new SimulatedPaymentGateway();
  paymentsService = new PaymentsService(prisma, gateway, () => clock(), ordersService);
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A8_DB, false);
  if (instance) await stopPostgres(instance);
  if (hadSavedSecret) process.env.PAYMENT_WEBHOOK_SECRET = savedSecret;
  else delete process.env.PAYMENT_WEBHOOK_SECRET;
});

// --- 1. initiate ------------------------------------------------------------

test('A8-BOOK-01 create order -> initiate -> checkoutUrl sim.payments.local, amount = dp, INITIATED attempt', async () => {
  const { orderId, order, initiated } = await setupOrder('a8b1');
  assert.ok(initiated.checkoutUrl.startsWith('https://sim.payments.local/checkout/'), `checkoutUrl=${initiated.checkoutUrl}`);
  assert.ok(initiated.providerRef.startsWith('sim_'), `providerRef=${initiated.providerRef}`);
  // amount = min(DP_FIXED_AMOUNT default 50000, total)
  assert.equal(initiated.amount, order.dpAmount);
  assert.equal(initiated.amount, '50000');
  assert.equal(initiated.expiresAt, order.dpDeadlineAt);
  assert.equal(initiated.dpDeadlineAt, order.dpDeadlineAt);
  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'INITIATED');
  assert.equal(attempt.orderId, orderId);
  assert.equal(attempt.provider, 'SIMULATED');
  assert.equal(attempt.amount.toString(), '50000');
  assert.equal(attempt.paidAt, null);
  // order unchanged
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'PENDING_PAYMENT');
});

// --- 2. valid signed webhook SUCCEEDED before deadline ----------------------

test('A8-BOOK-02 valid signed SUCCEEDED before deadline -> CONFIRMED everywhere, attempt SUCCEEDED + paid_at', async () => {
  const { orderId, initiated } = await setupOrder('a8b2');
  const event = succeededEvent(initiated.providerRef, initiated.amount);
  const { raw, signature } = signAndSend(event);
  const result = await paymentsService.handleWebhook(raw, signature);
  assert.deepEqual(result, { status: 'confirmed' });

  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'CONFIRMED');
  const children = await prisma.childBooking.findMany({ where: { orderId } });
  assert.equal(children.length, 1);
  assert.equal(children[0].status, 'CONFIRMED');
  assert.ok(children[0].confirmedAt, 'confirmed_at set');
  const reservations = await reservationCounts(orderId);
  assert.ok(reservations.total >= 1);
  assert.equal(reservations.confirmed, reservations.total, 'all reservations CONFIRMED');
  assert.equal(reservations.held, 0);
  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'SUCCEEDED');
  assert.ok(attempt.paidAt, 'paid_at set');
  // event recorded
  const events = await prisma.paymentEvent.findMany({ where: { eventId: event.eventId } });
  assert.equal(events.length, 1);
  assert.equal(events[0].provider, 'SIMULATED');
  assert.ok(events[0].payloadHash.length === 64);
});

// --- 3. wrong signature -> 401, nothing changed -----------------------------

test('A8-BOOK-03 wrong signature -> 401, nothing changed', async () => {
  const { orderId, initiated } = await setupOrder('a8b3');
  const event = succeededEvent(initiated.providerRef, initiated.amount);
  const raw = Buffer.from(JSON.stringify(event), 'utf8');
  const before = await prisma.paymentEvent.count();
  await assert.rejects(
    () => paymentsService.handleWebhook(raw, 'sha256=' + '0'.repeat(64)),
    (err) => err instanceof HttpError && err.status === 401 && err.code === 'INVALID_SIGNATURE',
  );
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'PENDING_PAYMENT');
  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'INITIATED');
  assert.equal(attempt.paidAt, null);
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.held, reservations.total);
  assert.equal(await prisma.paymentEvent.count(), before, 'no event recorded on bad signature');
});

// --- 4. duplicate event -----------------------------------------------------

test('A8-BOOK-04 duplicate event (same eventId twice) -> second duplicate, one row, effects not doubled', async () => {
  const { orderId, initiated } = await setupOrder('a8b4');
  const event = succeededEvent(initiated.providerRef, initiated.amount);
  const { raw, signature } = signAndSend(event);

  const first = await paymentsService.handleWebhook(raw, signature);
  assert.deepEqual(first, { status: 'confirmed' });
  const attemptAfterFirst = await attemptByRef(initiated.providerRef);
  const paidAtFirst = attemptAfterFirst.paidAt;
  const reservationsFirst = await reservationCounts(orderId);
  const eventsFirst = await prisma.paymentEvent.count({ where: { eventId: event.eventId } });
  assert.equal(eventsFirst, 1);

  const second = await paymentsService.handleWebhook(raw, signature);
  assert.deepEqual(second, { status: 'duplicate' });
  assert.equal(await prisma.paymentEvent.count({ where: { eventId: event.eventId } }), 1, 'one payment_event row');
  const attemptAfterSecond = await attemptByRef(initiated.providerRef);
  assert.equal(attemptAfterSecond.paidAt?.getTime(), paidAtFirst?.getTime(), 'paid_at unchanged');
  assert.equal(attemptAfterSecond.status, 'SUCCEEDED');
  const reservationsSecond = await reservationCounts(orderId);
  assert.deepEqual(reservationsSecond, reservationsFirst, 'reservation count unchanged');
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'CONFIRMED');
});

// --- 5. late success -> MANUAL_ACTION_REQUIRED, expire, never confirm -------

test('A8-BOOK-05 late success -> attempt MANUAL_ACTION_REQUIRED, order EXPIRED, reservations EXPIRED, not CONFIRMED', async () => {
  const { orderId, initiated } = await setupOrder('a8b5');
  // move order deadline into the past (order still PENDING_PAYMENT)
  await prisma.order.update({ where: { id: orderId }, data: { dpDeadlineAt: new Date(NOW.getTime() - 60_000) } });

  const event = succeededEvent(initiated.providerRef, initiated.amount);
  const { raw, signature } = signAndSend(event);
  const result = await paymentsService.handleWebhook(raw, signature);
  assert.deepEqual(result, { status: 'manual_action_required' });

  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'MANUAL_ACTION_REQUIRED');
  assert.equal(attempt.paidAt, null);
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'EXPIRED', 'not CONFIRMED');
  const children = await prisma.childBooking.findMany({ where: { orderId } });
  assert.ok(children.every((c) => c.status === 'EXPIRED'));
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.expired, reservations.total);
  assert.equal(reservations.confirmed, 0);
});

// --- 6. expiry: expireOverdueOrders + job.tick + lazy read path -------------

test('A8-BOOK-06a expiry: expireOverdueOrders -> EXPIRED + slot free (new order same slot succeeds)', async () => {
  const customerId = await createCustomer('a8b6a');
  const slotStartsAt = slot();
  const order = await ordersService.createOrder(customerId, `k-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slotStartsAt, durationHours: 2, equipment: [] });
  const orderId = order.body.orderId;
  const other = await createCustomer('a8b6a-other');

  await prisma.order.update({ where: { id: orderId }, data: { dpDeadlineAt: new Date(NOW.getTime() - 60_000) } });
  const { expiredOrders } = await ordersService.expireOverdueOrders(new Date(NOW.getTime()));
  assert.equal(expiredOrders, 1);

  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'EXPIRED');
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.expired, reservations.total, 'reservations EXPIRED');

  // slot free: new order for same slot succeeds (different customer)
  const again = await ordersService.createOrder(other, `k2-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slotStartsAt, durationHours: 2, equipment: [] });
  assert.equal(again.body.status, 'PENDING_PAYMENT');
});

test('A8-BOOK-06b expiry: job.tick() -> EXPIRED + slot free', async () => {
  const customerId = await createCustomer('a8b6b');
  const slotStartsAt = slot();
  const order = await ordersService.createOrder(customerId, `k-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slotStartsAt, durationHours: 2, equipment: [] });
  const orderId = order.body.orderId;
  const other = await createCustomer('a8b6b-other');
  await prisma.order.update({ where: { id: orderId }, data: { dpDeadlineAt: new Date(Date.now() - 60_000) } });

  const job = new OrderExpiryJob(ordersService); // tick() uses real current time
  await job.tick();

  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'EXPIRED');
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.expired, reservations.total);
  // slot free: new order for same slot succeeds
  const again = await ordersService.createOrder(other, `k2-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slotStartsAt, durationHours: 2, equipment: [] });
  assert.equal(again.body.status, 'PENDING_PAYMENT');
});

test('A8-BOOK-06c expiry: GET /orders/:id read path -> lazy expiry applied', async () => {
  const customerId = await createCustomer('a8b6c');
  const order = await ordersService.createOrder(customerId, `k-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slot(), durationHours: 2, equipment: [] });
  const orderId = order.body.orderId;
  await prisma.order.update({ where: { id: orderId }, data: { dpDeadlineAt: new Date(NOW.getTime() - 60_000) } });

  const controller = new OrdersController(ordersService, { async hasPermission() { return false; } });
  const view = await controller.read(orderId, { user: { id: customerId } });
  assert.equal(view.status, 'EXPIRED');
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'EXPIRED');
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.expired, reservations.total);
  assert.equal(view.orderId, orderId);
  assert.ok(view.totalAmount !== undefined && view.dpAmount !== undefined);
  assert.ok('payment' in view);
});

// --- 7. FAILED event --------------------------------------------------------

test('A8-BOOK-07 FAILED event -> attempt FAILED, order still PENDING_PAYMENT', async () => {
  const { orderId, initiated } = await setupOrder('a8b7');
  const event = succeededEvent(initiated.providerRef, initiated.amount, { status: 'FAILED', eventId: `evt-${randomUUID()}` });
  const { raw, signature } = signAndSend(event);
  await paymentsService.handleWebhook(raw, signature);

  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'FAILED');
  assert.equal(attempt.paidAt, null);
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'PENDING_PAYMENT');
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.held, reservations.total, 'reservations unchanged HELD');
});

// --- 8. amount mismatch -> 422, no confirm ----------------------------------

test('A8-BOOK-08 amount mismatch -> 422 AMOUNT_MISMATCH, no confirm, event recorded, attempt stays INITIATED', async () => {
  const { orderId, initiated } = await setupOrder('a8b8');
  const wrongAmount = (BigInt(initiated.amount) + 1n).toString();
  const event = succeededEvent(initiated.providerRef, wrongAmount);
  const { raw, signature } = signAndSend(event);

  await assert.rejects(
    () => paymentsService.handleWebhook(raw, signature),
    (err) => err instanceof HttpError && err.status === 422 && err.code === 'AMOUNT_MISMATCH',
  );

  const attempt = await attemptByRef(initiated.providerRef);
  assert.equal(attempt.status, 'INITIATED');
  assert.equal(attempt.paidAt, null);
  const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(dbOrder.status, 'PENDING_PAYMENT');
  const events = await prisma.paymentEvent.findMany({ where: { eventId: event.eventId } });
  assert.equal(events.length, 1, 'event recorded');
  const reservations = await reservationCounts(orderId);
  assert.equal(reservations.held, reservations.total);
});

// --- extra: already_processed / initiate reuse ------------------------------

test('A8-BOOK-09 already terminal attempt -> already_processed (no double effects)', async () => {
  const { initiated } = await setupOrder('a8b9');
  const first = succeededEvent(initiated.providerRef, initiated.amount);
  await paymentsService.handleWebhook(...(() => { const s = signAndSend(first); return [s.raw, s.signature]; })());
  // a *different* event id for an already-SUCCEEDED attempt
  const second = succeededEvent(initiated.providerRef, initiated.amount, { eventId: `evt-${randomUUID()}` });
  const s2 = signAndSend(second);
  const result = await paymentsService.handleWebhook(s2.raw, s2.signature);
  assert.deepEqual(result, { status: 'already_processed' });
});

test('A8-BOOK-10 initiate reuses existing non-expired INITIATED attempt', async () => {
  const { orderId, customerId, initiated } = await setupOrder('a8b10');
  const again = await paymentsService.initiate(orderId, customerId);
  assert.equal(again.paymentId, initiated.paymentId);
  assert.equal(again.providerRef, initiated.providerRef);
  const count = await prisma.paymentAttempt.count({ where: { orderId } });
  assert.equal(count, 1);
});

// --- extra: unknown provider_ref -> 404, event row still recorded -----------

test('A8-BOOK-11 unknown provider_ref -> 404 NOT_FOUND, event row still recorded', async () => {
  const event = succeededEvent('sim_does-not-exist', '50000', { eventId: `evt-${randomUUID()}` });
  const { raw, signature } = signAndSend(event);
  const before = await prisma.paymentEvent.count();
  await assert.rejects(
    () => paymentsService.handleWebhook(raw, signature),
    (err) => err instanceof HttpError && err.status === 404 && err.code === 'NOT_FOUND',
  );
  assert.equal(await prisma.paymentEvent.count(), before + 1, 'event row still recorded');
  const events = await prisma.paymentEvent.findMany({ where: { eventId: event.eventId } });
  assert.equal(events.length, 1);
});

// --- F2: deadline boundary consistent `<=` in lazy + bulk expiry -----------

test('A8-BOOK-12 boundary now == dpDeadlineAt -> both lazy per-order and bulk job expire (`<=`)', async () => {
  const customerId = await createCustomer('a8b12');
  const mk = async (tag) => {
    const c = await createCustomer(tag);
    const o = await ordersService.createOrder(c, `k-${randomUUID()}`, { studioId: STUDIO_ID, startsAt: slot(), durationHours: 2, equipment: [] });
    return { customer: c, orderId: o.body.orderId };
  };
  const boundary = new Date(NOW.getTime() + 30 * 60_000); // == dpDeadlineAt (submittedAt NOW + 30m)

  // lazy per-order at exact boundary
  const a = await mk('a8b12-a');
  let r = await ordersService.expireOverdueOrder(a.orderId, boundary);
  assert.equal(r, true, 'lazy expireOverdueOrder expires at now == dpDeadlineAt');
  assert.equal((await prisma.order.findUnique({ where: { id: a.orderId } })).status, 'EXPIRED');

  // bulk job at exact boundary
  const b = await mk('a8b12-b');
  const res = await ordersService.expireOverdueOrders(boundary);
  assert.ok(res.expiredOrders >= 1);
  assert.equal((await prisma.order.findUnique({ where: { id: b.orderId } })).status, 'EXPIRED');

  void customerId;
});
