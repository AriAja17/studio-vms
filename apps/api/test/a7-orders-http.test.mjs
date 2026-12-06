// A7 (MVP H4): POST /orders HTTP tests. Nest fakes, no DB.
// Run after `npm run build`: node --test apps/api/test/a7-orders-http.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { OrdersController } = require('../dist/orders/orders.controller.js');
const { OrdersService } = require('../dist/orders/orders.service.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const STUDIO_ID = '11111111-1111-1111-1111-111111111111';
const ACTIVE_USER = { id: 'user-customer-1', fullName: 'Customer', email: 'cust@example.test', accountStatus: 'ACTIVE' };
const VALID_BODY = { studioId: STUDIO_ID, startsAt: '2026-12-07T02:00:00.000Z', durationHours: 2 };

class FakeRbacService {
  constructor() { this.granted = new Set(['order:create']); }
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

class FakeOrdersService {
  constructor() { this.calls = []; this.result = null; }
  async createOrder(customerId, idempotencyKey, input) {
    this.calls.push({ customerId, idempotencyKey, input });
    return this.result ?? {
      status: 201,
      body: {
        orderId: 'order-1', childBookingId: 'cb-1', status: 'PENDING_PAYMENT',
        submittedAt: '2026-12-06T12:00:00.000Z', dpDeadlineAt: '2026-12-06T12:30:00.000Z',
        currency: 'IDR', totalAmount: '300000', dpAmount: '50000', lines: [],
      },
    };
  }
}

let app;
let baseUrl;
let fakeRbac;
let fakePrisma;
let fakeOrders;
let sessionService;

before(async () => {
  fakeRbac = new FakeRbacService();
  fakePrisma = new FakePrisma();
  fakePrisma.addUser(ACTIVE_USER);
  fakeOrders = new FakeOrdersService();

  class TestAppModule {}
  Module({
    controllers: [OrdersController],
    providers: [
      { provide: OrdersService, useValue: fakeOrders },
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      { provide: RbacService, useValue: fakeRbac },
      { provide: SessionService, useFactory: (p) => new SessionService(p), inject: [PRISMA_CLIENT] },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);

  // PermissionsGuard injects RbacService class token.
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
  sessionService = app.get(SessionService);
});

after(async () => { if (app) await app.close(); });

async function sessionCookie() {
  const { rawToken } = await sessionService.issue(ACTIVE_USER.id);
  return `${SESSION_COOKIE}=${rawToken}`;
}

async function request({ method = 'POST', body, cookie, origin, idempotencyKey, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['content-type'] = 'application/json';
  if (cookie) h.cookie = cookie;
  if (origin) h.origin = origin;
  if (idempotencyKey !== undefined) h['idempotency-key'] = idempotencyKey;
  const res = await fetch(`${baseUrl}/orders`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

test('A7-01 no session -> 401 UNAUTHENTICATED', async () => {
  const { res, json } = await request({ body: VALID_BODY, idempotencyKey: 'k1' });
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
});

test('A7-02 session without order:create -> 403 FORBIDDEN', async () => {
  const cookie = await sessionCookie();
  fakeRbac.granted = new Set();
  const { res, json } = await request({ body: VALID_BODY, cookie, idempotencyKey: 'k1' });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
  fakeRbac.granted = new Set(['order:create']);
});

test('A7-03 missing Idempotency-Key -> 400 IDEMPOTENCY_KEY_REQUIRED', async () => {
  const cookie = await sessionCookie();
  const { res, json } = await request({ body: VALID_BODY, cookie });
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'IDEMPOTENCY_KEY_REQUIRED');
  assertTraceId(json);
});

test('A7-04 invalid body -> 400 INVALID_REQUEST', async () => {
  const cookie = await sessionCookie();
  // missing studioId
  let r = await request({ body: { startsAt: VALID_BODY.startsAt, durationHours: 2 }, cookie, idempotencyKey: 'k' });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  // duration 0
  r = await request({ body: { ...VALID_BODY, durationHours: 0 }, cookie, idempotencyKey: 'k' });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  // bad equipment
  r = await request({ body: { ...VALID_BODY, equipment: [{ equipmentId: 'not-a-uuid', quantity: 1 }] }, cookie, idempotencyKey: 'k' });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
  r = await request({ body: { ...VALID_BODY, equipment: [{ equipmentId: STUDIO_ID, quantity: 0 }] }, cookie, idempotencyKey: 'k' });
  assert.equal(r.res.status, 400); assert.equal(r.json.error.code, 'INVALID_REQUEST');
  assertTraceId(r.json);
});

test('A7-05 mismatched Origin -> 403 CSRF_ORIGIN_REJECTED', async () => {
  const cookie = await sessionCookie();
  const { res, json } = await request({ body: VALID_BODY, cookie, idempotencyKey: 'k', origin: 'http://evil.example' });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(json);
});

test('A7-06 success -> 201 with dpAmount + dpDeadlineAt; customerId from session; key from header', async () => {
  const cookie = await sessionCookie();
  fakeOrders.calls.length = 0;
  const { res, json } = await request({ body: VALID_BODY, cookie, idempotencyKey: 'key-abc' });
  assert.equal(res.status, 201);
  assert.ok(json.dpAmount !== undefined, 'dpAmount present');
  assert.ok(json.dpDeadlineAt !== undefined, 'dpDeadlineAt present');
  assert.equal(json.status, 'PENDING_PAYMENT');
  assert.equal(fakeOrders.calls.length, 1);
  assert.equal(fakeOrders.calls[0].customerId, ACTIVE_USER.id, 'customerId from session');
  assert.equal(fakeOrders.calls[0].idempotencyKey, 'key-abc', 'key from header');
  assert.equal(fakeOrders.calls[0].input.studioId, STUDIO_ID);
});

test('A7-07 replay: service returns stored status 200 -> controller returns 200 same body', async () => {
  const cookie = await sessionCookie();
  const stored = {
    orderId: 'order-x', childBookingId: 'cb-x', status: 'PENDING_PAYMENT',
    submittedAt: '2026-12-06T12:00:00.000Z', dpDeadlineAt: '2026-12-06T12:30:00.000Z',
    currency: 'IDR', totalAmount: '300000', dpAmount: '50000', lines: [],
  };
  fakeOrders.result = { status: 200, body: stored };
  const { res, json } = await request({ body: VALID_BODY, cookie, idempotencyKey: 'key-abc' });
  assert.equal(res.status, 200);
  assert.deepEqual(json, stored);
  fakeOrders.result = null;
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
