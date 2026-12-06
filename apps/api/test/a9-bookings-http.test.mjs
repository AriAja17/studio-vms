// A9 (MVP H6): bookings HTTP tests. Nest fakes, deterministic CLOCK.
// Run after `npm run build`: node --test apps/api/test/a9-bookings-http.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { BookingsController } = require('../dist/bookings/bookings.controller.js');
const { BookingsService } = require('../dist/bookings/bookings.service.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');
const { CLOCK } = require('../dist/availability/availability.service.js');

const NOW = new Date('2026-12-06T12:00:00.000Z');
const CREDIT_NOTE = 'DP menjadi kredit (dicatat manual, tanpa ledger)';
const FORFEIT_NOTE = 'DP hangus';

const CUSTOMER_A = { id: 'aaaaaaaa-0000-4000-8000-00000000000a', fullName: 'Customer A', email: 'a@example.test', accountStatus: 'ACTIVE' };
const CUSTOMER_B = { id: 'bbbbbbbb-0000-4000-8000-00000000000b', fullName: 'Customer B', email: 'b@example.test', accountStatus: 'ACTIVE' };
const BOOKING_B_ID = 'bbbbbbbb-0000-4000-8000-0000000000b1';

// --- fakes -------------------------------------------------------------------

class FakeRbacService {
  constructor() { this.granted = new Set(); }
  async hasPermission(_userId, code) { return this.granted.has(code); }
}

class FakePrisma {
  constructor() { this.users = new Map(); this.sessions = []; }
  user = { findUnique: async ({ where }) => this.users.get(where.id) ?? null };
  authSession = {
    create: async ({ data }) => { const row = { id: 's1', ...data }; this.sessions.push(row); return row; },
    findFirst: async ({ where }) => {
      const expiresAt = where.expiresAt?.gt;
      return this.sessions.find((r) => r.sessionHash === where.sessionHash && (!expiresAt || r.expiresAt.getTime() > expiresAt.getTime())) ?? null;
    },
    deleteMany: async ({ where }) => { const n = this.sessions.length; this.sessions = this.sessions.filter((r) => r.sessionHash !== where.sessionHash); return { count: n - this.sessions.length }; },
  };
  addUser(u) { this.users.set(u.id, { ...u }); }
}

// --- fake prisma for a real BookingsService cancel test -----------------------

function makeCancelFakePrisma({ startsAt, status = 'CONFIRMED', orderStatus = 'CONFIRMED', ownerId = CUSTOMER_A.id }) {
  const booking = {
    id: BOOKING_B_ID, order_id: 'bbbbbbbb-0000-4000-8000-0000000000f1', studio_id: 's1',
    starts_at: startsAt, ends_at: new Date(new Date(startsAt).getTime() + 2 * 3600_000),
    duration_hours: '2', status, cancelled_at: null, cancel_note: null, active_price_snapshot_id: 'snap1',
  };
  const order = { id: booking.order_id, customer_id: ownerId, status: orderStatus };
  const captured = { childBookingUpdates: [], orderUpdates: [], reservationUpdates: [] };
  const prisma = {
    captured,
    order: {
      findMany: async () => [{ id: order.id, customerId: order.customer_id, status: order.status }],
      findUnique: async () => ({ id: order.id, customerId: order.customer_id, status: order.status }),
      update: async ({ data }) => { captured.orderUpdates.push(data); Object.assign(order, data); return order; },
    },
    childBooking: { update: async ({ data }) => { captured.childBookingUpdates.push(data); Object.assign(booking, data); return booking; } },
    resourceReservation: { updateMany: async (args) => { captured.reservationUpdates.push(args); return { count: 0 }; } },
    studio: { findMany: async () => [{ id: 's1', name: 'Studio B' }] },
    priceSnapshot: { findMany: async () => [{ id: 'snap1', totalAmount: 200000n }] },
    async $transaction(fn) { return fn(this); },
    async $queryRaw(sql) {
      const text = (sql.strings ?? []).join(' ');
      const values = sql.values ?? [];
      if (text.includes('FROM child_bookings')) return booking.id === values[0] ? [booking] : [];
      if (text.includes('FROM orders')) return order.id === values[0] ? [{ id: order.id, customer_id: order.customer_id, status: order.status }] : [];
      return [];
    },
  };
  return prisma;
}

// --- Nest app -----------------------------------------------------------------

let app;
let baseUrl;
let fakeRbac;
let fakePrisma;
let fakeBookings;
let sessionService;

class FakeBookingsService {
  constructor() {
    this.calls = [];
    this.booking = {
      bookingId: BOOKING_B_ID, orderId: 'o1', orderStatus: 'CONFIRMED', studioId: 's1', studioName: 'Studio B',
      startsAt: '2026-12-08T12:00:00.000Z', endsAt: '2026-12-08T14:00:00.000Z', durationHours: '2',
      status: 'CONFIRMED', totalAmount: '200000', dpAmount: '50000', cancelledAt: null, cancelNote: null,
    };
  }
  async listMine(customerId, filter) { this.calls.push({ method: 'listMine', customerId, filter }); return [this.booking]; }
  async listOperational(filter) { this.calls.push({ method: 'listOperational', filter }); return [this.booking]; }
  async getForViewer(bookingId, viewer) {
    this.calls.push({ method: 'getForViewer', bookingId, viewer });
    // Simulate real service behavior for ownership.
    const ownerId = bookingId === BOOKING_B_ID ? CUSTOMER_B.id : CUSTOMER_A.id;
    if (viewer.id !== ownerId && !viewer.canReadOperational) {
      const { HttpError } = require('../dist/common/http-error.js');
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    }
    return this.booking;
  }
  async cancel(bookingId, viewer) {
    this.calls.push({ method: 'cancel', bookingId, viewer });
    const { HttpError } = require('../dist/common/http-error.js');
    const ownerId = bookingId === BOOKING_B_ID ? CUSTOMER_B.id : CUSTOMER_A.id;
    if (viewer.id !== ownerId && !viewer.canCancelManage) throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    return { ...this.booking, status: 'CANCELLED', note: CREDIT_NOTE };
  }
  async updateStatus(bookingId, target) { this.calls.push({ method: 'updateStatus', bookingId, target }); return { ...this.booking, status: target }; }
}

before(async () => {
  fakeRbac = new FakeRbacService();
  fakePrisma = new FakePrisma();
  fakePrisma.addUser(CUSTOMER_A);
  fakePrisma.addUser(CUSTOMER_B);
  fakeBookings = new FakeBookingsService();

  class TestAppModule {}
  Module({
    controllers: [BookingsController],
    providers: [
      { provide: BookingsService, useValue: fakeBookings },
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      { provide: RbacService, useValue: fakeRbac },
      { provide: SessionService, useFactory: (p) => new SessionService(p), inject: [PRISMA_CLIENT] },
      { provide: CLOCK, useValue: () => new Date(NOW.getTime()) },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);

  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
  sessionService = app.get(SessionService);
});

after(async () => { if (app) await app.close(); });

async function sessionCookie(user) {
  const { rawToken } = await sessionService.issue(user.id);
  return `${SESSION_COOKIE}=${rawToken}`;
}

async function request(path, { method = 'GET', body, cookie, origin, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['content-type'] = 'application/json';
  if (cookie) h.cookie = cookie;
  if (origin) h.origin = origin;
  const res = await fetch(`${baseUrl}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

// 1. no session -> 401 on /me/bookings
test('A9-01 no session -> 401 on /me/bookings', async () => {
  const { res, json } = await request('/me/bookings');
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
});

// 2. Customer A gets 403 for GET /bookings/{B} (other customer, no operational permission)
test('A9-02 Customer A gets 403 for GET /bookings/{B}', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  const { res, json } = await request(`/bookings/${BOOKING_B_ID}`, { cookie });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
});

// 3. Customer A gets 403 for POST /bookings/{B}/cancel
test('A9-03 Customer A gets 403 for POST /bookings/{B}/cancel', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  const { res, json } = await request(`/bookings/${BOOKING_B_ID}/cancel`, { method: 'POST', cookie });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
});

// 4. Owner sees own booking 200; canReadOperational viewer sees it 200.
test('A9-04 owner sees own booking 200; canReadOperational viewer sees it 200', async () => {
  // Owner (Customer B owns BOOKING_B_ID in this fake) -> 200.
  const ownerCookie = await sessionCookie(CUSTOMER_B);
  const owner = await request(`/bookings/${BOOKING_B_ID}`, { cookie: ownerCookie });
  assert.equal(owner.res.status, 200);
  assert.equal(owner.json.bookingId, BOOKING_B_ID);
  // View model carries no customer personal data.
  assert.ok(!('customerId' in owner.json) && !('email' in owner.json) && !('fullName' in owner.json));
  for (const key of ['bookingId','orderId','orderStatus','studioId','studioName','startsAt','endsAt','durationHours','status','totalAmount','dpAmount','cancelledAt','cancelNote']) {
    assert.ok(key in owner.json, `view model has ${key}`);
  }

  // canReadOperational viewer (non-owner Customer A with booking:read-operational) -> 200.
  const aCookie = await sessionCookie(CUSTOMER_A);
  fakeRbac.granted = new Set(['booking:read-operational']);
  const staff = await request(`/bookings/${BOOKING_B_ID}`, { cookie: aCookie });
  assert.equal(staff.res.status, 200);
  assert.equal(staff.json.bookingId, BOOKING_B_ID);
  fakeRbac.granted = new Set();
});

// 5. Boundary: exactly 24:00:00 -> credit; exactly 23:59:59 -> forfeit (real service, fake DB).
test('A9-05 cancel boundary 24:00:00 -> credit note; 23:59:59 -> DP hangus', async () => {
  // startsAt exactly 24h after NOW.
  const exact24 = new Date(NOW.getTime() + 24 * 3600_000).toISOString();
  const prisma24 = makeCancelFakePrisma({ startsAt: exact24 });
  const svc24 = new BookingsService(prisma24, () => new Date(NOW.getTime()));
  const r24 = await svc24.cancel(BOOKING_B_ID, { id: CUSTOMER_A.id, canCancelManage: false });
  assert.equal(r24.note, CREDIT_NOTE);
  assert.equal(r24.cancelNote, CREDIT_NOTE);
  assert.equal(prisma24.captured.childBookingUpdates[0].cancelNote, CREDIT_NOTE);

  // startsAt exactly 23:59:59 after NOW.
  const just2359 = new Date(NOW.getTime() + 24 * 3600_000 - 1000).toISOString();
  const prisma23 = makeCancelFakePrisma({ startsAt: just2359 });
  const svc23 = new BookingsService(prisma23, () => new Date(NOW.getTime()));
  const r23 = await svc23.cancel(BOOKING_B_ID, { id: CUSTOMER_A.id, canCancelManage: false });
  assert.equal(r23.note, FORFEIT_NOTE);
  assert.equal(r23.cancelNote, FORFEIT_NOTE);
  assert.equal(prisma23.captured.childBookingUpdates[0].cancelNote, FORFEIT_NOTE);
});

// 6. Invalid transitions -> 409 INVALID_STATUS_TRANSITION; valid CONFIRMED -> CHECKED_IN -> COMPLETED 200.
test('A9-06 invalid transitions 409; valid CONFIRMED -> CHECKED_IN -> COMPLETED 200', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  fakeRbac.granted = new Set(['booking:read-operational']);
  // HTTP shape checks; transition validity itself is service-side (see A9 DB test).
  const ok1 = await request(`/bookings/${BOOKING_B_ID}/status`, { method: 'PATCH', cookie, body: { status: 'CHECKED_IN' } });
  assert.equal(ok1.res.status, 200);
  const ok2 = await request(`/bookings/${BOOKING_B_ID}/status`, { method: 'PATCH', cookie, body: { status: 'COMPLETED' } });
  assert.equal(ok2.res.status, 200);
  // Invalid body -> 400 INVALID_REQUEST.
  const bad = await request(`/bookings/${BOOKING_B_ID}/status`, { method: 'PATCH', cookie, body: { status: 'CONFIRMED' } });
  assert.equal(bad.res.status, 400);
  assert.equal(bad.json.error.code, 'INVALID_REQUEST');
  assertTraceId(bad.json);
  // No permission -> 403.
  fakeRbac.granted = new Set();
  const forbidden = await request(`/bookings/${BOOKING_B_ID}/status`, { method: 'PATCH', cookie, body: { status: 'CHECKED_IN' } });
  assert.equal(forbidden.res.status, 403);
});

test('A9-06b service invalid transitions -> 409 INVALID_STATUS_TRANSITION', async () => {
  // Real service against a minimal fake DB, checking transition rules.
  async function attempt(current, target) {
    const prisma = {
      async $transaction(fn) { return fn(this); },
      async $queryRaw(sql) {
        const text = (sql.strings ?? []).join(' ');
        if (text.includes('FROM child_bookings')) return [{ id: BOOKING_B_ID, order_id: 'o1', studio_id: 's1', starts_at: NOW, ends_at: NOW, duration_hours: '2', status: current, cancelled_at: null, cancel_note: null, active_price_snapshot_id: null }];
        if (text.includes('FROM orders')) return [{ id: 'o1', customer_id: CUSTOMER_A.id, status: current }];
        return [];
      },
      childBooking: { update: async () => ({}) },
      order: { update: async () => ({}), findMany: async () => [{ id: 'o1', customerId: CUSTOMER_A.id, status: current }] },
      studio: { findMany: async () => [{ id: 's1', name: 'S' }] },
      priceSnapshot: { findMany: async () => [] },
    };
    const svc = new BookingsService(prisma, () => new Date(NOW.getTime()));
    return svc.updateStatus(BOOKING_B_ID, target);
  }
  const { HttpError } = require('../dist/common/http-error.js');
  // CONFIRMED -> COMPLETED invalid
  await assert.rejects(() => attempt('CONFIRMED', 'COMPLETED'), (e) => e instanceof HttpError && e.status === 409 && e.code === 'INVALID_STATUS_TRANSITION');
  // PENDING_PAYMENT -> CHECKED_IN invalid
  await assert.rejects(() => attempt('PENDING_PAYMENT', 'CHECKED_IN'), (e) => e instanceof HttpError && e.status === 409 && e.code === 'INVALID_STATUS_TRANSITION');
  // COMPLETED -> CHECKED_IN invalid
  await assert.rejects(() => attempt('COMPLETED', 'CHECKED_IN'), (e) => e instanceof HttpError && e.status === 409 && e.code === 'INVALID_STATUS_TRANSITION');
  // unknown current status -> same code
  await assert.rejects(() => attempt('WEIRD_UNKNOWN', 'CHECKED_IN'), (e) => e instanceof HttpError && e.status === 409 && e.code === 'INVALID_STATUS_TRANSITION');
  // valid chain
  const r1 = await attempt('CONFIRMED', 'CHECKED_IN');
  assert.equal(r1.status, 'CHECKED_IN');
  const r2 = await attempt('CHECKED_IN', 'COMPLETED');
  assert.equal(r2.status, 'COMPLETED');
});

// 7. Staff list without permission 403; with booking:read-operational 200 and filters passed correctly.
test('A9-07 staff list without permission 403; with permission 200; filters passed', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  // without permission
  let r = await request('/bookings', { cookie });
  assert.equal(r.res.status, 403);
  // with permission + filters
  fakeRbac.granted = new Set(['booking:read-operational']);
  fakeBookings.calls.length = 0;
  r = await request('/bookings?status=CONFIRMED&date=2026-12-07', { cookie });
  assert.equal(r.res.status, 200);
  const call = fakeBookings.calls.find((c) => c.method === 'listOperational');
  assert.deepEqual(call.filter, { status: 'CONFIRMED', date: '2026-12-07' });
  r = await request('/bookings?from=2026-12-07&to=2026-12-09', { cookie });
  assert.equal(r.res.status, 200);
  const call2 = fakeBookings.calls.filter((c) => c.method === 'listOperational').at(-1);
  assert.deepEqual(call2.filter, { from: '2026-12-07', to: '2026-12-09' });
  fakeRbac.granted = new Set();
});

// 8. Invalid filter (bad status, bad date 2026-13-01, from > to) -> 400.
test('A9-08 invalid filter -> 400 INVALID_REQUEST', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  fakeRbac.granted = new Set(['booking:read-operational']);
  let r = await request('/bookings?status=NOPE', { cookie });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  r = await request('/bookings?date=2026-13-01', { cookie });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  r = await request('/bookings?from=2026-12-09&to=2026-12-07', { cookie });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  // also on /me/bookings
  r = await request('/me/bookings?date=2026-13-01', { cookie });
  assert.equal(r.res.status, 400);
  r = await request('/me/bookings?unknown=1', { cookie });
  assert.equal(r.res.status, 400);
  fakeRbac.granted = new Set();
});

// 9. Cancel on already CANCELLED -> 409.
test('A9-09 cancel on already CANCELLED -> 409', async () => {
  const { HttpError } = require('../dist/common/http-error.js');
  const startsAt = new Date(NOW.getTime() + 48 * 3600_000).toISOString();
  const prisma = makeCancelFakePrisma({ startsAt, status: 'CANCELLED', orderStatus: 'CANCELLED' });
  const svc = new BookingsService(prisma, () => new Date(NOW.getTime()));
  await assert.rejects(
    () => svc.cancel(BOOKING_B_ID, { id: CUSTOMER_A.id, canCancelManage: false }),
    (e) => e instanceof HttpError && e.status === 409 && e.code === 'BOOKING_NOT_CANCELLABLE',
  );
  assert.equal(prisma.captured.childBookingUpdates.length, 0, 'nothing written');
});

// 10. Origin mismatch on cancel -> 403 CSRF_ORIGIN_REJECTED.
test('A9-10 origin mismatch on cancel -> 403 CSRF_ORIGIN_REJECTED', async () => {
  const cookie = await sessionCookie(CUSTOMER_A);
  const { res, json } = await request(`/bookings/${BOOKING_B_ID}/cancel`, { method: 'POST', cookie, origin: 'http://evil.example' });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(json);
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
