// A9 (MVP H6): booking cancel + status transitions (embedded Postgres,
// real Prisma + services). Run after `npm run build`:
// node --test apps/api/test/a9-bookings-db.test.mjs
// Fresh `vms_a9` database; `prisma migrate deploy`; stop postgres in `after`.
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
const { BookingsService } = require('../dist/bookings/bookings.service.js');
const { HttpError } = require('../dist/common/http-error.js');

const A9_DB = 'vms_a9';
const APP_TZ = 'Asia/Jakarta';
const NOW_ISO = '2026-12-06T12:00:00.000Z';
const NOW = new Date(NOW_ISO);

const STUDIO_ID = 'a9a00001-0000-4000-8000-000000000001';
const CREDIT_NOTE = 'DP menjadi kredit (dicatat manual, tanpa ledger)';
const FORFEIT_NOTE = 'DP hangus';

let instance;
let prisma;
let bookingsService;
let clock = () => new Date(NOW.getTime());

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

// Insert minimal order + child booking + one active reservation.
async function insertBooking({ customerId, startsAt, bookingStatus = 'CONFIRMED', orderStatus = 'CONFIRMED', reservationStatus = 'CONFIRMED' }) {
  // Fresh studio per booking: avoid studio-overlap EXCLUDE conflicts across tests.
  const studioId = randomUUID();
  await prisma.studio.create({ data: { id: studioId, name: 'Studio ' + randomUUID().slice(0, 8), hourlyRate: 150000n, status: 'ACTIVE', startGranularityMinutes: 15 } });
  const orderId = randomUUID();
  const childId = randomUUID();
  const endsAt = new Date(startsAt.getTime() + 2 * 3600_000);
  await prisma.order.create({ data: { id: orderId, customerId, channel: 'ONLINE', status: orderStatus, submittedAt: NOW, dpDeadlineAt: new Date(NOW.getTime() + 30 * 60_000), currency: 'IDR' } });
  await prisma.childBooking.create({ data: { id: childId, orderId, studioId, startsAt, endsAt, durationHours: 2, status: bookingStatus } });
  await prisma.resourceReservation.create({
    data: { resourceType: 'STUDIO', studioId, customerId, orderId, childBookingId: childId, status: reservationStatus, startsAt, endsAt, quantity: null },
  });
  return { orderId, childId };
}

before(async () => {
  process.env.APP_TIMEZONE = APP_TZ;
  delete process.env.DP_FIXED_AMOUNT;
  instance = await startPostgres();
  const url = urlFor(A9_DB);
  await resetDatabase(A9_DB, true);
  const out = execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  assert.match(out, /All migrations have been successfully applied/);

  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  await prisma.studio.create({
    data: {
      id: STUDIO_ID, name: 'Studio A9', hourlyRate: 150000n, status: 'ACTIVE', startGranularityMinutes: 15,
      operatingHours: { create: Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day,
        opensAt: new Date(Date.UTC(1970, 0, 1, 0, 0, 0)),
        closesAt: new Date(Date.UTC(1970, 0, 1, 23, 59, 0)),
      })) },
    },
  });

  bookingsService = new BookingsService(prisma, () => clock());
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A9_DB, false);
  if (instance) await stopPostgres(instance);
});

// 1. cancel >= 24h -> child CANCELLED with credit note, order CANCELLED, reservations CANCELLED.
test('A9-DB-01 cancel >=24h -> child CANCELLED + credit note, order CANCELLED, reservations CANCELLED', async () => {
  const customerId = await createCustomer('a9db1');
  const startsAt = new Date(NOW.getTime() + 48 * 3600_000); // exactly 48h -> >= 24h
  const { orderId, childId } = await insertBooking({ customerId, startsAt });

  const result = await bookingsService.cancel(childId, { id: customerId, canCancelManage: false });
  assert.equal(result.note, CREDIT_NOTE);
  assert.equal(result.status, 'CANCELLED');
  assert.equal(result.cancelNote, CREDIT_NOTE);
  assert.ok(result.cancelledAt, 'cancelledAt set');
  assert.equal(result.durationHours, '2');

  const child = await prisma.childBooking.findUnique({ where: { id: childId } });
  assert.equal(child.status, 'CANCELLED');
  assert.equal(child.cancelNote, CREDIT_NOTE);
  assert.ok(child.cancelledAt, 'cancelled_at persisted');
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(order.status, 'CANCELLED');
  const reservations = await prisma.resourceReservation.findMany({ where: { orderId } });
  assert.ok(reservations.length >= 1);
  assert.ok(reservations.every((r) => r.status === 'CANCELLED'), 'reservations CANCELLED');
});

// 1b. boundary exactly 24:00:00 -> credit; 23:59:59 -> forfeit (DB).
test('A9-DB-01b boundary exactly 24:00:00 credit vs 23:59:59 forfeit', async () => {
  const customerId = await createCustomer('a9db1b');
  const exact24 = new Date(NOW.getTime() + 24 * 3600_000);
  const a = await insertBooking({ customerId, startsAt: exact24 });
  const ra = await bookingsService.cancel(a.childId, { id: customerId, canCancelManage: false });
  assert.equal(ra.note, CREDIT_NOTE);

  const customer2 = await createCustomer('a9db1b2');
  const just2359 = new Date(NOW.getTime() + 24 * 3600_000 - 1000);
  const b = await insertBooking({ customerId: customer2, startsAt: just2359 });
  const rb = await bookingsService.cancel(b.childId, { id: customer2, canCancelManage: false });
  assert.equal(rb.note, FORFEIT_NOTE);
});

// 2. cancel < 24h -> note DP hangus.
test('A9-DB-02 cancel <24h -> DP hangus', async () => {
  const customerId = await createCustomer('a9db2');
  const startsAt = new Date(NOW.getTime() + 3 * 3600_000); // 3h -> < 24h
  const { childId } = await insertBooking({ customerId, startsAt });
  const result = await bookingsService.cancel(childId, { id: customerId, canCancelManage: false });
  assert.equal(result.note, FORFEIT_NOTE);
  const child = await prisma.childBooking.findUnique({ where: { id: childId } });
  assert.equal(child.cancelNote, FORFEIT_NOTE);
});

// already started -> 409 BOOKING_ALREADY_STARTED; already cancelled -> 409 BOOKING_NOT_CANCELLABLE.
test('A9-DB-02b already started -> 409; already CANCELLED -> 409', async () => {
  const customerId = await createCustomer('a9db2b');
  const started = await insertBooking({ customerId, startsAt: new Date(NOW.getTime() - 1000) });
  await assert.rejects(
    () => bookingsService.cancel(started.childId, { id: customerId, canCancelManage: false }),
    (e) => e instanceof HttpError && e.status === 409 && e.code === 'BOOKING_ALREADY_STARTED',
  );
  const cancelled = await insertBooking({ customerId, startsAt: new Date(NOW.getTime() + 48 * 3600_000), bookingStatus: 'CANCELLED', orderStatus: 'CANCELLED' });
  await assert.rejects(
    () => bookingsService.cancel(cancelled.childId, { id: customerId, canCancelManage: false }),
    (e) => e instanceof HttpError && e.status === 409 && e.code === 'BOOKING_NOT_CANCELLABLE',
  );
});

// 3. invalid transition rejected and row unchanged.
test('A9-DB-03 invalid transition rejected; row unchanged', async () => {
  const customerId = await createCustomer('a9db3');
  const startsAt = new Date(NOW.getTime() + 48 * 3600_000);
  const { orderId, childId } = await insertBooking({ customerId, startsAt });
  const before = await prisma.childBooking.findUnique({ where: { id: childId } });

  // CONFIRMED -> COMPLETED is invalid.
  await assert.rejects(
    () => bookingsService.updateStatus(childId, 'COMPLETED'),
    (e) => e instanceof HttpError && e.status === 409 && e.code === 'INVALID_STATUS_TRANSITION',
  );
  const afterChild = await prisma.childBooking.findUnique({ where: { id: childId } });
  assert.deepEqual(afterChild, before, 'child booking row unchanged');
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(order.status, 'CONFIRMED', 'order row unchanged');
  const reservations = await prisma.resourceReservation.findMany({ where: { orderId } });
  assert.ok(reservations.every((r) => r.status === 'CONFIRMED'), 'reservations unchanged');
});

// 4. CONFIRMED -> CHECKED_IN -> COMPLETED persisted; order status synchronized.
test('A9-DB-04 CONFIRMED -> CHECKED_IN -> COMPLETED persisted; order synchronized', async () => {
  const customerId = await createCustomer('a9db4');
  const startsAt = new Date(NOW.getTime() + 48 * 3600_000);
  const { orderId, childId } = await insertBooking({ customerId, startsAt });

  const checkedIn = await bookingsService.updateStatus(childId, 'CHECKED_IN');
  assert.equal(checkedIn.status, 'CHECKED_IN');
  assert.equal(checkedIn.orderStatus, 'CHECKED_IN');
  let child = await prisma.childBooking.findUnique({ where: { id: childId } });
  assert.equal(child.status, 'CHECKED_IN');
  let order = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(order.status, 'CHECKED_IN');
  let reservations = await prisma.resourceReservation.findMany({ where: { orderId } });
  assert.ok(reservations.every((r) => r.status === 'CONFIRMED'), 'CHECKED_IN: reservations unchanged (CONFIRMED)');

  const completed = await bookingsService.updateStatus(childId, 'COMPLETED');
  assert.equal(completed.status, 'COMPLETED');
  assert.equal(completed.orderStatus, 'COMPLETED');
  child = await prisma.childBooking.findUnique({ where: { id: childId } });
  assert.equal(child.status, 'COMPLETED');
  order = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(order.status, 'COMPLETED');
  reservations = await prisma.resourceReservation.findMany({ where: { orderId } });
  assert.ok(reservations.every((r) => r.status === 'CONFIRMED'), 'COMPLETED: reservations kept CONFIRMED');
});

// view model sanity + listMine / listOperational filtering.
test('A9-DB-05 listMine + listOperational filtering; money strings; no customer PII', async () => {
  const customerId = await createCustomer('a9db5');
  const startsAt = new Date(NOW.getTime() + 48 * 3600_000);
  const { childId } = await insertBooking({ customerId, startsAt });

  const mine = await bookingsService.listMine(customerId, {});
  const mineBooking = mine.find((b) => b.bookingId === childId);
  assert.ok(mineBooking, 'own booking listed');
  assert.equal(typeof mineBooking.totalAmount, 'string');
  assert.equal(typeof mineBooking.dpAmount, 'string');
  assert.equal(mineBooking.durationHours, '2');
  assert.ok(!('customerId' in mineBooking) && !('email' in mineBooking) && !('fullName' in mineBooking));
  // own list excludes other customers' bookings
  const otherCustomer = await createCustomer('a9db5-other');
  const otherMine = await bookingsService.listMine(otherCustomer, {});
  assert.ok(!otherMine.some((b) => b.bookingId === childId));

  // operational list sees it; status filter works; date filter works.
  const all = await bookingsService.listOperational({});
  assert.ok(all.some((b) => b.bookingId === childId));
  const filtered = await bookingsService.listOperational({ status: 'CANCELLED' });
  assert.ok(!filtered.some((b) => b.bookingId === childId));
  const byDate = await bookingsService.listOperational({ date: startsAt.toISOString().slice(0, 10) });
  assert.ok(byDate.some((b) => b.bookingId === childId), 'date filter matches startsAt day');
  const mineFiltered = await bookingsService.listMine(customerId, { status: 'CONFIRMED' });
  assert.ok(mineFiltered.some((b) => b.bookingId === childId));
});


