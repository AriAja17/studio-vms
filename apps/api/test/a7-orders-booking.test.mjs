// A7 (MVP H4): atomic booking tests (embedded Postgres, real Prisma + services).
// Run after `npm run build`: node --test apps/api/test/a7-orders-booking.test.mjs
// Fresh `vms_a7` database; `prisma migrate deploy`; seed one studio + hours +
// equipment + users; call OrdersService directly (no sessions).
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

const A7_DB = 'vms_a7';
const APP_TZ = 'Asia/Jakarta';

// Deterministic clock. Sunday 2026-12-06 19:00 Jakarta (= 12:00 UTC).
const NOW_ISO = '2026-12-06T12:00:00.000Z';
const NOW = new Date(NOW_ISO);

const STUDIO_ID = 'a7a00001-0000-4000-8000-000000000001';
const STUDIO2_ID = 'a7a00001-0000-4000-8000-000000000002';
const EQUIP1_ID = 'a7e00001-0000-4000-8000-000000000002';
const EQUIP_ID = 'a7e00001-0000-4000-8000-000000000001';
const HOURLY_RATE = 150000n;
const EQUIP_RATE = 25000n;
const EQUIP_TOTAL = 4;

let instance;
let prisma;
let service;
let clock = () => new Date(NOW.getTime());

// Valid slot: a distinct UTC day offset; tomorrow+ 10:00 local Jakarta (=03:00Z), Mon+.
function slot(dayOffset, hourUtc = 3) {
  return new Date(Date.UTC(2026, 11, 7 + dayOffset, hourUtc, 0, 0, 0));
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

function baseInput(overrides = {}) {
  return { studioId: STUDIO_ID, startsAt: slot(0), durationHours: 2, equipment: [], ...overrides };
}

before(async () => {
  process.env.APP_TIMEZONE = APP_TZ;
  process.env.AVAILABILITY_NOW = NOW_ISO;
  delete process.env.DP_DEADLINE_MINUTES;
  delete process.env.DP_FIXED_AMOUNT;

  instance = await startPostgres();
  const url = urlFor(A7_DB);
  await resetDatabase(A7_DB, true);
  const out = execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  assert.match(out, /All migrations have been successfully applied/);

  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  // Seed one studio open all day every day + one equipment with stock.
  await prisma.studio.create({
    data: {
      id: STUDIO_ID, name: 'Studio A7', hourlyRate: HOURLY_RATE, status: 'ACTIVE', startGranularityMinutes: 15,
      operatingHours: { create: Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day,
        opensAt: new Date(Date.UTC(1970, 0, 1, 0, 0, 0)),
        closesAt: new Date(Date.UTC(1970, 0, 1, 23, 59, 0)),
      })) },
    },
  });
  await prisma.equipment.create({ data: { id: EQUIP_ID, name: 'Mic', totalQuantity: EQUIP_TOTAL, rate: EQUIP_RATE, status: 'ACTIVE' } });

  const availability = new AvailabilityService(prisma, () => new Date(NOW.getTime()));
  const pricing = new PricingService(prisma, availability);
  service = new OrdersService(prisma, availability, pricing, () => clock());
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A7_DB, false);
  if (instance) await stopPostgres(instance);
});

test('A7-BOOK-01 concurrency: two parallel createOrder same slot (different customers) -> exactly one wins', async () => {
  const c1 = await createCustomer('c1');
  const c2 = await createCustomer('c2');
  const at = slot(1);
  const results = await Promise.allSettled([
    service.createOrder(c1, 'key-c1', baseInput({ startsAt: at })),
    service.createOrder(c2, 'key-c2', baseInput({ startsAt: at })),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1, `exactly one fulfilled, got ${JSON.stringify(results.map((r) => r.status))}`);
  assert.equal(rejected.length, 1);
  const reason = rejected[0].reason;
  assert.equal(reason.status, 409);
  assert.equal(reason.code, 'SLOT_UNAVAILABLE');
});

test('A7-BOOK-02 idempotency: same key + same body twice -> stored body (same orderId, 201), one order', async () => {
  const customer = await createCustomer('idem');
  const key = 'idem-key-1';
  const input = baseInput({ startsAt: slot(2) });
  const first = await service.createOrder(customer, key, input);
  const second = await service.createOrder(customer, key, input);
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(second.body.orderId, first.body.orderId, 'same orderId');
  assert.deepEqual(second.body, first.body, 'same body');
  const orders = await prisma.order.findMany({ where: { customerId: customer } });
  assert.equal(orders.length, 1, 'only one order');
});

test('A7-BOOK-03 idempotency: same key + different body -> 422 IDEMPOTENCY_KEY_REUSED', async () => {
  const customer = await createCustomer('idem2');
  const key = 'idem-key-2';
  await service.createOrder(customer, key, baseInput({ startsAt: slot(3) }));
  await assert.rejects(
    () => service.createOrder(customer, key, baseInput({ startsAt: slot(3), durationHours: 3 })),
    (err) => err.status === 422 && err.code === 'IDEMPOTENCY_KEY_REUSED',
  );
});

test('A7-BOOK-04 one pending order: second order same customer (different slot) -> 409 ORDER_PENDING_EXISTS', async () => {
  const customer = await createCustomer('pending');
  await service.createOrder(customer, 'k1', baseInput({ startsAt: slot(4) }));
  await assert.rejects(
    () => service.createOrder(customer, 'k2', baseInput({ startsAt: slot(5) })),
    (err) => {
      assert.equal(err.status, 409);
      assert.equal(err.code, 'ORDER_PENDING_EXISTS');
      assert.ok(err.details && typeof err.details.orderId === 'string', 'details.orderId');
      return true;
    },
  );
});

test('A7-BOOK-05 response contains dpAmount (string) + dpDeadlineAt ~30min after submittedAt', async () => {
  const customer = await createCustomer('dp');
  const { status, body } = await service.createOrder(customer, 'k-dp', baseInput({ startsAt: slot(6) }));
  assert.equal(status, 201);
  assert.equal(typeof body.totalAmount, 'string');
  assert.equal(typeof body.dpAmount, 'string');
  const submitted = Date.parse(body.submittedAt);
  const deadline = Date.parse(body.dpDeadlineAt);
  assert.ok(Number.isFinite(submitted) && Number.isFinite(deadline));
  assert.equal(deadline - submitted, 30 * 60 * 1000, 'dpDeadlineAt ~30min after submittedAt');
  assert.equal(body.currency, 'IDR');
  assert.equal(body.dpAmount, BigInt(body.totalAmount) < 50000n ? body.totalAmount : '50000');
});

test('A7-BOOK-06 price snapshot persisted: studio + equipment lines; total = sum(lines)', async () => {
  const customer = await createCustomer('snap');
  const input = baseInput({ startsAt: slot(7), equipment: [{ equipmentId: EQUIP_ID, quantity: 2 }] });
  const { body } = await service.createOrder(customer, 'k-snap', input);

  const child = await prisma.childBooking.findUnique({ where: { id: body.childBookingId } });
  assert.ok(child.activePriceSnapshotId, 'activePriceSnapshotId set');

  const snapshot = await prisma.priceSnapshot.findUnique({ where: { id: child.activePriceSnapshotId } });
  assert.ok(snapshot);
  assert.equal(snapshot.currency, 'IDR');

  const lines = await prisma.priceSnapshotLine.findMany({ where: { snapshotId: snapshot.id } });
  assert.ok(lines.length >= 2, 'studio + equipment lines');
  assert.ok(lines.some((l) => l.lineType === 'STUDIO' && l.sourceId === STUDIO_ID));
  assert.ok(lines.some((l) => l.lineType === 'EQUIPMENT' && l.sourceId === EQUIP_ID));

  const sumLines = lines.reduce((acc, l) => acc + l.lineAmount, 0n);
  assert.equal(snapshot.totalAmount, sumLines, 'total = sum(lines)');
  assert.equal(snapshot.totalAmount, BigInt(body.totalAmount));

  const order = await prisma.order.findUnique({ where: { id: body.orderId } });
  assert.equal(order.status, 'PENDING_PAYMENT');
  assert.equal(order.channel, 'ONLINE');
  assert.equal(order.currency, 'IDR');
  assert.equal(child.status, 'PENDING_PAYMENT');
  assert.equal(child.studioId, STUDIO_ID);
});

test('A7-BOOK-07 reservation rows: STUDIO HELD incl. 2h buffer; EQUIPMENT HELD with quantity', async () => {
  const customer = await createCustomer('res');
  const qty = 3;
  const input = baseInput({ startsAt: slot(8), durationHours: 1, equipment: [{ equipmentId: EQUIP_ID, quantity: qty }] });
  const { body } = await service.createOrder(customer, 'k-res', input);

  const reservations = await prisma.resourceReservation.findMany({ where: { orderId: body.orderId } });
  const studio = reservations.find((r) => r.resourceType === 'STUDIO');
  const equipment = reservations.find((r) => r.resourceType === 'EQUIPMENT');
  assert.ok(studio, 'STUDIO reservation');
  assert.equal(studio.status, 'HELD');
  assert.equal(studio.studioId, STUDIO_ID);
  assert.equal(studio.quantity, null);
  assert.ok(equipment, 'EQUIPMENT reservation');
  assert.equal(equipment.status, 'HELD');
  assert.equal(equipment.equipmentId, EQUIP_ID);
  assert.equal(equipment.quantity, qty);

  const startsAt = studio.startsAt.getTime();
  const endsAt = studio.endsAt.getTime();
  const range = await prisma.$queryRaw`SELECT active_blocked_range::text AS r, buffered_until FROM resource_reservations WHERE id = ${studio.id}::uuid`;
  const blockedUntil = new Date(range[0].buffered_until).getTime();
  assert.equal(blockedUntil, endsAt + 2 * 3_600_000, 'STUDIO buffered_until = endsAt + 2h');
  assert.ok(range[0].r.length > 0);
  assert.ok(startsAt < endsAt);
});

test('A7-BOOK-09 concurrency F1: two concurrent createOrder SAME key + same body -> both 201 same body, one order', async () => {
  const customer = await createCustomer('idemconc');
  const key = 'concurrent-key';
  const at = slot(10);
  const input = baseInput({ startsAt: at });
  const results = await Promise.allSettled([
    service.createOrder(customer, key, input),
    service.createOrder(customer, key, input),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(rejected.length, 0, `no rejections, got ${JSON.stringify(rejected.map((r) => String(r.reason && r.reason.message || r.reason)))}`);
  assert.equal(fulfilled.length, 2);
  const a = fulfilled[0].value;
  const b = fulfilled[1].value;
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  assert.equal(a.body.orderId, b.body.orderId, 'same orderId');
  assert.deepEqual(a.body, b.body, 'same 201 body');
  const orders = await prisma.order.findMany({ where: { customerId: customer } });
  assert.equal(orders.length, 1, 'exactly one order');
  const keys = await prisma.idempotencyKey.findMany({ where: { userId: customer, key } });
  assert.equal(keys.length, 1, 'exactly one idempotency row');
});

test('A7-BOOK-10 concurrency F3: same equipment stock 1 + different studios -> exactly one winner (equipment row lock)', async () => {
  // second studio, open all day every day
  await prisma.studio.create({
    data: {
      id: STUDIO2_ID, name: 'Studio A7 Two', hourlyRate: HOURLY_RATE, status: 'ACTIVE', startGranularityMinutes: 15,
      operatingHours: { create: Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day, opensAt: new Date(Date.UTC(1970, 0, 1, 0, 0, 0)), closesAt: new Date(Date.UTC(1970, 0, 1, 23, 59, 0)),
      })) },
    },
  });
  // same equipment, stock exactly 1
  await prisma.equipment.create({ data: { id: EQUIP1_ID, name: 'Shared Mic', totalQuantity: 1, rate: EQUIP_RATE, status: 'ACTIVE' } });

  const c1 = await createCustomer('eq1');
  const c2 = await createCustomer('eq2');
  const at = slot(11);
  const equipment = [{ equipmentId: EQUIP1_ID, quantity: 1 }];
  const results = await Promise.allSettled([
    service.createOrder(c1, 'eqk1', baseInput({ studioId: STUDIO_ID, startsAt: at, equipment })),
    service.createOrder(c2, 'eqk2', baseInput({ studioId: STUDIO2_ID, startsAt: at, equipment })),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1, `exactly one winner, got ${JSON.stringify(results.map((r) => r.status))}`);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(rejected[0].reason.code, 'SLOT_UNAVAILABLE');
  // equipment stock never oversold
  const held = await prisma.resourceReservation.aggregate({ _sum: { quantity: true }, where: { equipmentId: EQUIP1_ID, status: 'HELD' } });
  assert.ok((held._sum.quantity ?? 0) <= 1, 'no equipment oversold');
});

test('A7-BOOK-08 expireOverdueOrders(future now) -> EXPIRED order + reservations; slot free for new order', async () => {
  const customer = await createCustomer('exp');
  const at = slot(9);
  const { body } = await service.createOrder(customer, 'k-exp', baseInput({ startsAt: at, durationHours: 2 }));

  // not yet overdue
  let r = await service.expireOverdueOrders(new Date(NOW.getTime() + 10 * 60_000));
  assert.equal(r.expiredOrders, 0);

  // future now past dpDeadlineAt (also expires earlier pending orders in shared DB)
  const future = new Date(NOW.getTime() + 60 * 60_000);
  r = await service.expireOverdueOrders(future);
  assert.ok(r.expiredOrders >= 1, `expiredOrders>=1 got ${r.expiredOrders}`);

  const order = await prisma.order.findUnique({ where: { id: body.orderId } });
  assert.equal(order.status, 'EXPIRED');
  const child = await prisma.childBooking.findFirst({ where: { orderId: body.orderId } });
  assert.equal(child.status, 'EXPIRED');
  const reservations = await prisma.resourceReservation.findMany({ where: { orderId: body.orderId } });
  assert.ok(reservations.length > 0);
  assert.ok(reservations.every((x) => x.status === 'EXPIRED'), 'all reservations EXPIRED');

  // slot free for a new order (different customer, same slot)
  const other = await createCustomer('exp2');
  const created = await service.createOrder(other, 'k-exp2', baseInput({ startsAt: at, durationHours: 2 }));
  assert.equal(created.status, 201);
});
