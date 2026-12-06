// B4 (MVP H8): POST /assisted/orders. Embedded Postgres; real services + HTTP.
// existing customer, new customer, missing permissions 403, validation 400.
// Run after `npm run build`: node --test apps/api/test/b4-assisted-booking.test.mjs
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

const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');
const { AccountService } = require('../dist/auth/account.service.js');
const { PasswordService } = require('../dist/auth/password.service.js');
const { AssistedOrdersController } = require('../dist/orders/assisted-orders.controller.js');
const { OrdersService } = require('../dist/orders/orders.service.js');
const { AvailabilityService } = require('../dist/availability/availability.service.js');
const { PricingService } = require('../dist/pricing/pricing.service.js');

const DB = 'vms_b4';
const STUDIO_ID = 'b4a00001-0000-4000-8000-000000000001';
const STAFF_ID = 'b4a00004-0000-4000-8000-000000000001';
const EXISTING_CUSTOMER_ID = 'b4a00004-0000-4000-8000-000000000002';
const EXISTING_EMAIL = `existing-${randomUUID()}@example.test`;
const NOW = new Date('2026-12-06T00:00:00.000Z');
const BOOK_START = '2026-12-07T03:00:00.000Z'; // Monday 10:00 local Jakarta, 2h in hours

let instance; let prisma; let app; let baseUrl; let sessionService; let granted; let ordersService; let savedDatabaseUrl; let savedAppTz; let savedDp; let savedDeadline; let savedAvailabilityNow;

function urlFor(database) { const u = new URL(config().url); u.pathname = `/${database}`; return u.toString(); }
async function adminClient() { const u = new URL(config().url); return new pg.Client({ host: '127.0.0.1', port: config().port, user: config().user, password: decodeURIComponent(u.password), database: 'postgres' }); }
async function resetDatabase(database, create) { const admin = await adminClient(); await admin.connect(); try { await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [database]); await admin.query(`DROP DATABASE IF EXISTS "${database}"`); if (create) await admin.query(`CREATE DATABASE "${database}"`); } finally { await admin.end(); } }

let cookie;

class FakeTokenDelivery { constructor() { this.configured = true; this.deliveries = []; } async deliver(m) { this.deliveries.push({ ...m }); } }

before(async () => {
  savedDatabaseUrl = process.env.DATABASE_URL; savedAppTz = process.env.APP_TIMEZONE; savedDp = process.env.DP_FIXED_AMOUNT; savedDeadline = process.env.DP_DEADLINE_MINUTES; savedAvailabilityNow = process.env.AVAILABILITY_NOW;
  process.env.APP_TIMEZONE = 'Asia/Jakarta';
  delete process.env.DP_FIXED_AMOUNT; delete process.env.DP_DEADLINE_MINUTES; delete process.env.AVAILABILITY_NOW;
  instance = await startPostgres();
  const url = urlFor(DB); await resetDatabase(DB, true);
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  await prisma.user.create({ data: { id: STAFF_ID, fullName: 'Staff', email: `staff-${randomUUID()}@example.test`, accountStatus: 'ACTIVE', emailVerifiedAt: new Date(), phone: null, passwordHash: null } });
  await prisma.user.create({ data: { id: EXISTING_CUSTOMER_ID, fullName: 'Existing Customer', email: EXISTING_EMAIL, accountStatus: 'ACTIVE', emailVerifiedAt: new Date(), phone: null, passwordHash: null } });
  await prisma.studio.create({ data: { id: STUDIO_ID, name: 'Studio Melodi', hourlyRate: 150000n, status: 'ACTIVE', startGranularityMinutes: 15 } });
  await prisma.studioOperatingHour.createMany({ data: Array.from({ length: 7 }, (_, d) => ({ studioId: STUDIO_ID, dayOfWeek: d, opensAt: new Date(Date.UTC(1970, 0, 1, 9, 0)), closesAt: new Date(Date.UTC(1970, 0, 1, 21, 0)) })) });

  sessionService = new SessionService(prisma);
  granted = new Set(['customer:lookup', 'booking:create:assisted']);
  const accountService = new AccountService(prisma, new PasswordService(), new FakeTokenDelivery());
  const availability = new AvailabilityService(prisma, () => new Date(NOW.getTime()));
  const pricing = new PricingService(prisma, availability);
  const orders = new OrdersService(prisma, availability, pricing, () => new Date(NOW.getTime()));
  ordersService = orders;

  class TestAppModule {}
  Module({
    controllers: [AssistedOrdersController],
    providers: [
      { provide: PRISMA_CLIENT, useValue: prisma },
      { provide: SessionService, useValue: sessionService },
      { provide: RbacService, useValue: { hasPermission: async (_u, code) => granted.has(code), getEffectivePermissions: async () => granted } },
      { provide: AccountService, useValue: accountService },
      { provide: OrdersService, useValue: orders },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();

  const { rawToken } = await sessionService.issue(STAFF_ID);
  cookie = `${SESSION_COOKIE}=${rawToken}`;
});

after(async () => {
  if (app) await app.close();
  if (prisma) await prisma.$disconnect();
  await resetDatabase(DB, false);
  if (instance) await stopPostgres(instance);
  if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = savedDatabaseUrl;
  if (savedAppTz === undefined) delete process.env.APP_TIMEZONE; else process.env.APP_TIMEZONE = savedAppTz;
  if (savedDp === undefined) delete process.env.DP_FIXED_AMOUNT; else process.env.DP_FIXED_AMOUNT = savedDp;
  if (savedDeadline === undefined) delete process.env.DP_DEADLINE_MINUTES; else process.env.DP_DEADLINE_MINUTES = savedDeadline;
  if (savedAvailabilityNow === undefined) delete process.env.AVAILABILITY_NOW; else process.env.AVAILABILITY_NOW = savedAvailabilityNow;
});

async function request(path, { method = 'POST', body, cookie: ck, origin, idempotencyKey } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (ck) headers.cookie = ck;
  if (origin) headers.origin = origin;
  if (idempotencyKey !== undefined) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

test('B4 existing customer -> order created for that customer + customerId', async () => {
  const r = await request('/assisted/orders', { cookie, idempotencyKey: `b4-existing-${randomUUID()}`, body: { customer: { email: EXISTING_EMAIL }, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 } });
  assert.equal(r.res.status, 201, r.text);
  assert.equal(r.json.customerId, EXISTING_CUSTOMER_ID);
  assert.equal(r.json.status, 'PENDING_PAYMENT');
  assert.equal(r.json.orderId.length > 0, true);
  // no new user created for existing email
  assert.equal(await prisma.user.count({ where: { email: EXISTING_EMAIL } }), 1);
});

test('B4 new customer -> find-or-create (fullName required when creating)', async () => {
  const email = `new-${randomUUID()}@example.test`;

  // missing fullName for a NEW customer -> 400
  const noName = await request('/assisted/orders', { cookie, idempotencyKey: `b4-noname-${randomUUID()}`, body: { customer: { email }, studioId: STUDIO_ID, startsAt: '2026-12-08T03:00:00.000Z', durationHours: 2 } });
  assert.equal(noName.res.status, 400, noName.text);
  assert.equal(await prisma.user.count({ where: { email } }), 0);

  // with fullName -> created
  const r = await request('/assisted/orders', { cookie, idempotencyKey: `b4-new-${randomUUID()}`, body: { customer: { email, fullName: 'New Customer', phone: '+628123' }, studioId: STUDIO_ID, startsAt: '2026-12-08T03:00:00.000Z', durationHours: 2 } });
  assert.equal(r.res.status, 201, r.text);
  const created = await prisma.user.findUnique({ where: { email } });
  assert.ok(created);
  assert.equal(r.json.customerId, created.id);
  assert.equal(created.fullName, 'New Customer');
});

test('B4 missing permissions -> 403', async () => {
  granted.clear();
  const r = await request('/assisted/orders', { cookie, idempotencyKey: `b4-403-${randomUUID()}`, body: { customer: { email: EXISTING_EMAIL }, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 } });
  assert.equal(r.res.status, 403);
  assert.equal(r.json.error.code, 'FORBIDDEN');
  granted.add('customer:lookup'); granted.add('booking:create:assisted');

  // only one permission -> still 403
  granted.delete('booking:create:assisted');
  const partial = await request('/assisted/orders', { cookie, idempotencyKey: `b4-403b-${randomUUID()}`, body: { customer: { email: EXISTING_EMAIL }, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 } });
  assert.equal(partial.res.status, 403);
  granted.add('booking:create:assisted');
});

test('B4 no session -> 401', async () => {
  const r = await request('/assisted/orders', { idempotencyKey: `b4-401-${randomUUID()}`, body: { customer: { email: EXISTING_EMAIL }, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 } });
  assert.equal(r.res.status, 401);
});

test('B4 validation -> 400', async () => {
  const valid = { customer: { email: EXISTING_EMAIL }, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 };
  const cases = [
    {},
    { customer: {}, studioId: STUDIO_ID, startsAt: BOOK_START, durationHours: 2 },
    { ...valid, customer: { email: 'not-email' } },
    { ...valid, studioId: 'nope' },
    { ...valid, startsAt: 'not-a-date' },
    { ...valid, durationHours: 0 },
    { ...valid, durationHours: 1.5 },
    { ...valid, extra: 1 },
    { ...valid, customer: { email: EXISTING_EMAIL, extra: 1 } },
  ];
  for (const body of cases) {
    const r = await request('/assisted/orders', { cookie, idempotencyKey: `b4-400-${randomUUID()}`, body });
    assert.equal(r.res.status, 400, `expected 400 for ${JSON.stringify(body)} got ${r.res.status} ${r.text}`);
    assert.equal(r.json.error.code === 'INVALID_REQUEST' || r.json.error.code === 'IDEMPOTENCY_KEY_REQUIRED', true);
  }
});

// F3 (H8 follow-up): same Idempotency-Key on POST /orders vs POST /assisted/orders
// must NOT cross-replay; idempotency is namespaced per endpoint.
test('F3 same Idempotency-Key on online + assisted for same customer never replays across endpoints', async () => {
  const key = `f3-${randomUUID()}`;
  const email = `f3-${randomUUID()}@example.test`;
  const customer = await prisma.user.create({ data: { fullName: 'F3 Customer', email, accountStatus: 'ACTIVE', emailVerifiedAt: new Date(), phone: null, passwordHash: null } });

  // distinct slots not used by earlier tests in this file (studio conflicts are cross-customer)
  const slotA = '2026-12-09T03:00:00.000Z'; // Wednesday 10:00 local
  const slotB = '2026-12-09T05:00:00.000Z'; // Wednesday 12:00 local

  // 1) online order POST /orders (default endpoint namespace) with key K for customer C
  const online = await ordersService.createOrder(customer.id, key, { studioId: STUDIO_ID, startsAt: new Date(slotA), durationHours: 2, equipment: [] });
  assert.equal(online.status, 201);
  const onlineOrderId = online.body.orderId;

  // free the customer + slot (test targets idempotency namespace, not pending-order rules)
  await prisma.order.update({ where: { id: onlineOrderId }, data: { status: 'CANCELLED' } });
  await prisma.childBooking.updateMany({ where: { orderId: onlineOrderId }, data: { status: 'CANCELLED' } });
  await prisma.resourceReservation.updateMany({ where: { orderId: onlineOrderId }, data: { status: 'CANCELLED' } });

  // 2) assisted order POST /assisted/orders with the SAME key K for the SAME customer
  const assistedBody = { customer: { email }, studioId: STUDIO_ID, startsAt: slotB, durationHours: 2 };
  const r = await request('/assisted/orders', { cookie, idempotencyKey: key, body: assistedBody });
  assert.equal(r.res.status, 201, r.text);
  // assisted creates its own order; never returns the online order's body
  assert.notEqual(r.json.orderId, onlineOrderId);
  assert.equal(r.json.customerId, customer.id);
  assert.notEqual(r.json.childBookingId, online.body.childBookingId);
  assert.equal(r.json.status, 'PENDING_PAYMENT');

  // idempotency keys stored under SEPARATE endpoint namespaces for same user+key
  const stored = await prisma.idempotencyKey.findMany({ where: { userId: customer.id, key } });
  const endpoints = stored.map((s) => s.endpoint).sort();
  assert.deepEqual(endpoints, ['POST /assisted/orders', 'POST /orders']);
  const assistedStored = stored.find((s) => s.endpoint === 'POST /assisted/orders');
  assert.equal(assistedStored.responseBody.orderId, r.json.orderId);
  assert.notEqual(assistedStored.responseBody.orderId, onlineOrderId);

  // replay assisted with same key -> own stored assisted response, not online body
  const replay = await request('/assisted/orders', { cookie, idempotencyKey: key, body: assistedBody });
  assert.equal(replay.res.status, 201, replay.text);
  assert.equal(replay.json.orderId, r.json.orderId);
  assert.notEqual(replay.json.orderId, onlineOrderId);

  // online replay still replays online order under its own namespace
  const onlineReplay = await ordersService.createOrder(customer.id, key, { studioId: STUDIO_ID, startsAt: new Date(slotA), durationHours: 2, equipment: [] });
  assert.equal(onlineReplay.body.orderId, onlineOrderId);
});
