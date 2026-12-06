// A10 (MVP H7): main flow end-to-end. Embedded Postgres `vms_a10`
// (scripts/pg-dev.mjs + `prisma migrate deploy`); real Prisma + real services +
// `SimulatedPaymentGateway` + fake token delivery. Fixed CLOCK for deterministic
// times inside operating hours. Each step prints a PASS line. No HTTP layer.
// Run after `npm run build`: node --test apps/api/test/a10-main-flow.test.mjs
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

const { AccountService } = require('../dist/auth/account.service.js');
const { PasswordService } = require('../dist/auth/password.service.js');
const { SessionService } = require('../dist/auth/session.service.js');
const { StudioService } = require('../dist/catalog/studio.service.js');
const { AvailabilityService } = require('../dist/availability/availability.service.js');
const { PricingService } = require('../dist/pricing/pricing.service.js');
const { OrdersService } = require('../dist/orders/orders.service.js');
const { PaymentsService } = require('../dist/payments/payments.service.js');
const { SimulatedPaymentGateway, signSimulatedPayload } = require('../dist/payments/simulated-payment-gateway.js');
const { BookingsService } = require('../dist/bookings/bookings.service.js');

const A10_DB = 'vms_a10';
const APP_TZ = 'Asia/Jakarta';
// Fixed clock. 2026-12-06T00:00:00Z = Sunday 07:00 local (Asia/Jakarta, UTC+7).
const NOW = new Date('2026-12-06T00:00:00.000Z');
// Booking inside operating hours: Monday 2026-12-07 10:00 local (=03:00Z), 2h.
const BOOKING_START_ISO = '2026-12-07T03:00:00.000Z';
const STUDIO_ID = 'a10a0001-0000-4000-8000-000000000001';
const HOURLY_RATE = 150000n;
const CURRENCY = 'IDR';
const EMAIL = `a10-${randomUUID()}@example.test`;
const PASSWORD = 'A10-' + randomUUID(); // test-only, never written to disk/logs

// Fake token delivery: capture raw verification token; no network. Never persisted.
class FakeTokenDelivery {
  constructor() { this.configured = true; this.deliveries = []; }
  async deliver(message) { this.deliveries.push({ ...message }); }
}

// random in-process secret; restored in `after`. Never a real secret; never written to any file.
const TEST_SECRET = 'a10-' + randomUUID();
const PAYMENT_WEBHOOK_SECRET_ENV = 'PAYMENT_WEBHOOK_SECRET';

let instance;
let prisma;
let accountService;
let sessionService;
let studioService;
let availabilityService;
let ordersService;
let paymentsService;
let bookingsService;
let gateway;
let tokenDelivery;

let savedSecret;
let hadSavedSecret = false;
let savedDatabaseUrl;
let savedAppTimezone;
let savedDpFixed;
let savedDpDeadline;
let savedAvailabilityNow;

const clock = () => new Date(NOW.getTime());

function urlFor(database) {
  const url = new URL(config().url);
  url.pathname = `/${database}`;
  return url.toString();
}

async function adminClient() {
  const url = new URL(config().url);
  return new pg.Client({
    host: '127.0.0.1',
    port: config().port,
    user: config().user,
    password: decodeURIComponent(url.password),
    database: 'postgres',
  });
}

async function resetDatabase(database, create) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [database]);
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    if (create) await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }
}

before(async () => {
  savedSecret = process.env[PAYMENT_WEBHOOK_SECRET_ENV];
  hadSavedSecret = Object.prototype.hasOwnProperty.call(process.env, PAYMENT_WEBHOOK_SECRET_ENV);
  savedDatabaseUrl = process.env.DATABASE_URL;
  savedAppTimezone = process.env.APP_TIMEZONE;
  savedDpFixed = process.env.DP_FIXED_AMOUNT;
  savedDpDeadline = process.env.DP_DEADLINE_MINUTES;
  savedAvailabilityNow = process.env.AVAILABILITY_NOW;

  process.env[PAYMENT_WEBHOOK_SECRET_ENV] = TEST_SECRET;
  process.env.APP_TIMEZONE = APP_TZ;
  delete process.env.DP_FIXED_AMOUNT;
  delete process.env.DP_DEADLINE_MINUTES;
  delete process.env.AVAILABILITY_NOW;

  instance = await startPostgres();
  const url = urlFor(A10_DB);
  await resetDatabase(A10_DB, true);
  const out = execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' },
  );
  assert.match(out, /All migrations have been successfully applied/);

  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  // Seed one ACTIVE studio inside operating hours (all days 09:00-21:00 local).
  await prisma.studio.create({
    data: {
      id: STUDIO_ID,
      name: 'Studio A10',
      hourlyRate: HOURLY_RATE,
      status: 'ACTIVE',
      startGranularityMinutes: 15,
      operatingHours: {
        create: Array.from({ length: 7 }, (_, day) => ({
          dayOfWeek: day,
          opensAt: new Date(Date.UTC(1970, 0, 1, 9, 0, 0)),
          closesAt: new Date(Date.UTC(1970, 0, 1, 21, 0, 0)),
        })),
      },
    },
  });

  tokenDelivery = new FakeTokenDelivery();
  accountService = new AccountService(prisma, new PasswordService(), tokenDelivery);
  sessionService = new SessionService(prisma);
  studioService = new StudioService(prisma);
  availabilityService = new AvailabilityService(prisma, clock);
  const pricingService = new PricingService(prisma, availabilityService);
  ordersService = new OrdersService(prisma, availabilityService, pricingService, clock);
  gateway = new SimulatedPaymentGateway();
  paymentsService = new PaymentsService(prisma, gateway, clock, ordersService);
  bookingsService = new BookingsService(prisma, clock);
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A10_DB, false);
  if (instance) await stopPostgres(instance);
  // Restore env.
  if (hadSavedSecret) process.env[PAYMENT_WEBHOOK_SECRET_ENV] = savedSecret;
  else delete process.env[PAYMENT_WEBHOOK_SECRET_ENV];
  if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = savedDatabaseUrl;
  if (savedAppTimezone === undefined) delete process.env.APP_TIMEZONE;
  else process.env.APP_TIMEZONE = savedAppTimezone;
  if (savedDpFixed === undefined) delete process.env.DP_FIXED_AMOUNT;
  else process.env.DP_FIXED_AMOUNT = savedDpFixed;
  if (savedDpDeadline === undefined) delete process.env.DP_DEADLINE_MINUTES;
  else process.env.DP_DEADLINE_MINUTES = savedDpDeadline;
  if (savedAvailabilityNow === undefined) delete process.env.AVAILABILITY_NOW;
  else process.env.AVAILABILITY_NOW = savedAvailabilityNow;
});

test('A10 main flow: register -> verify -> login -> studio -> availability -> order -> pay -> confirm -> staff status', async () => {
  // 1. AccountService.registerCustomer (Customer).
  const registered = await accountService.registerCustomer({
    fullName: 'A10 Customer',
    email: EMAIL,
    password: PASSWORD,
  });
  assert.ok(registered.userId, 'userId');
  assert.equal(registered.accountStatus, 'PENDING_VERIFICATION');
  console.log('PASS A10 step1 registerCustomer customer');

  // 2. verifyEmail(rawToken from delivery) -> ACTIVE.
  const verifyMessage = tokenDelivery.deliveries.find((d) => d.purpose === 'VERIFY_EMAIL');
  assert.ok(verifyMessage, 'VERIFY_EMAIL delivered');
  const verified = await accountService.verifyEmail(verifyMessage.rawToken);
  assert.ok(verified, 'verification succeeds');
  const afterVerify = await prisma.user.findUnique({ where: { id: registered.userId } });
  assert.equal(afterVerify.accountStatus, 'ACTIVE', 'account ACTIVE after verify');
  assert.ok(afterVerify.emailVerifiedAt, 'emailVerifiedAt set');
  console.log('PASS A10 step2 verifyEmail -> ACTIVE');

  // 3. authenticate(email, password) -> user; SessionService.issue -> session token.
  const user = await accountService.authenticate(EMAIL, PASSWORD);
  assert.ok(user, 'authenticated');
  assert.equal(user.id, registered.userId);
  const session = await sessionService.issue(user.id);
  assert.ok(session.rawToken, 'session token');
  const validated = await sessionService.validate(session.rawToken);
  assert.equal(validated.userId, user.id, 'session validates');
  console.log('PASS A10 step3 authenticate + session issue');

  // 4. StudioService.listActive -> studio exists.
  const studios = await studioService.listActive();
  assert.ok(studios.some((s) => s.id === STUDIO_ID), 'studio exists');
  console.log('PASS A10 step4 listActive studio');

  // 5. AvailabilityService.checkStudioAvailability -> available true.
  const availability = await availabilityService.checkStudioAvailability({
    studioId: STUDIO_ID,
    startsAt: new Date(BOOKING_START_ISO),
    durationHours: 2,
    equipment: [],
  });
  assert.equal(availability.available, true, JSON.stringify(availability.reasons));
  console.log('PASS A10 step5 availability available=true');

  // 6. OrdersService.createOrder -> 201, dpAmount + dpDeadlineAt.
  const order = await ordersService.createOrder(user.id, `a10-${randomUUID()}`, {
    studioId: STUDIO_ID,
    startsAt: new Date(BOOKING_START_ISO),
    durationHours: 2,
    equipment: [],
  });
  assert.equal(order.status, 201, 'createOrder 201');
  assert.ok(order.body.dpAmount, 'dpAmount');
  assert.ok(order.body.dpDeadlineAt, 'dpDeadlineAt');
  assert.equal(order.body.dpAmount, '50000', 'dpAmount=min(DP,total)');
  assert.equal(order.body.currency, CURRENCY);
  assert.equal(order.body.status, 'PENDING_PAYMENT');
  const orderId = order.body.orderId;
  const childBookingId = order.body.childBookingId;
  console.log('PASS A10 step6 createOrder 201 dpAmount+dpDeadlineAt');

  // 7. PaymentsService.initiate -> checkoutUrl.
  const initiated = await paymentsService.initiate(orderId, user.id);
  assert.ok(initiated.checkoutUrl, 'checkoutUrl');
  assert.ok(initiated.checkoutUrl.startsWith('https://sim.payments.local/checkout/'), 'simulated checkout url');
  assert.equal(initiated.amount, order.body.dpAmount);
  console.log('PASS A10 step7 payments.initiate checkoutUrl');

  // 8. handleWebhook with HMAC-signed SUCCEEDED event -> confirmed.
  const event = {
    eventId: `evt-${randomUUID()}`,
    providerRef: initiated.providerRef,
    status: 'SUCCEEDED',
    amount: initiated.amount,
    occurredAt: NOW.toISOString(),
  };
  const raw = JSON.stringify(event);
  const signature = signSimulatedPayload(raw, TEST_SECRET);
  const webhookResult = await paymentsService.handleWebhook(Buffer.from(raw, 'utf8'), signature);
  assert.deepEqual(webhookResult, { status: 'confirmed' }, 'webhook confirmed');
  console.log('PASS A10 step8 webhook SUCCEEDED confirmed');

  // 9. order/child/reservations CONFIRMED.
  const orderRow = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(orderRow.status, 'CONFIRMED', 'order CONFIRMED');
  const childRow = await prisma.childBooking.findUnique({ where: { id: childBookingId } });
  assert.equal(childRow.status, 'CONFIRMED', 'child CONFIRMED');
  const reservations = await prisma.resourceReservation.findMany({ where: { orderId } });
  assert.ok(reservations.length >= 1, 'reservations exist');
  assert.ok(reservations.every((r) => r.status === 'CONFIRMED'), 'reservations CONFIRMED');
  console.log('PASS A10 step9 order/child/reservations CONFIRMED');

  // 10. Staff BookingsService.updateStatus -> CHECKED_IN -> COMPLETED (persisted).
  const checkedIn = await bookingsService.updateStatus(childBookingId, 'CHECKED_IN');
  assert.equal(checkedIn.status, 'CHECKED_IN');
  assert.equal(checkedIn.orderStatus, 'CHECKED_IN');
  let persistedChild = await prisma.childBooking.findUnique({ where: { id: childBookingId } });
  let persistedOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(persistedChild.status, 'CHECKED_IN', 'CHECKED_IN persisted');
  assert.equal(persistedOrder.status, 'CHECKED_IN', 'order CHECKED_IN persisted');

  const completed = await bookingsService.updateStatus(childBookingId, 'COMPLETED');
  assert.equal(completed.status, 'COMPLETED');
  assert.equal(completed.orderStatus, 'COMPLETED');
  persistedChild = await prisma.childBooking.findUnique({ where: { id: childBookingId } });
  persistedOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert.equal(persistedChild.status, 'COMPLETED', 'COMPLETED persisted');
  assert.equal(persistedOrder.status, 'COMPLETED', 'order COMPLETED persisted');
  console.log('PASS A10 step10 staff CHECKED_IN -> COMPLETED persisted');
});
