// A8 (MVP H5): HTTP tests. Nest fakes, no DB.
// Run after `npm run build`: node --test apps/api/test/a8-payments-http.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { PaymentsController } = require('../dist/payments/payments.controller.js');
const { PaymentsService } = require('../dist/payments/payments.service.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');
const { HttpError } = require('../dist/common/http-error.js');

const ORDER_ID = '11111111-1111-1111-1111-111111111111';
const ACTIVE_USER = { id: 'user-customer-1', fullName: 'Customer', email: 'cust@example.test', accountStatus: 'ACTIVE' };

class FakeRbacService {
  constructor() { this.granted = new Set(['payment:initiate']); }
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

class FakePaymentsService {
  constructor() { this.initiateCalls = []; this.webhookCalls = []; this.initiateResult = null; this.webhookResult = null; }
  async initiate(orderId, customerId) {
    this.initiateCalls.push({ orderId, customerId });
    return this.initiateResult ?? {
      paymentId: 'pay-1',
      providerRef: 'sim_abc',
      checkoutUrl: 'https://sim.payments.local/checkout/sim_abc',
      amount: '50000',
      expiresAt: '2026-12-06T12:30:00.000Z',
      dpDeadlineAt: '2026-12-06T12:30:00.000Z',
    };
  }
  async handleWebhook(rawBody, signature) {
    this.webhookCalls.push({ rawBody, signature });
    return this.webhookResult ?? { status: 'confirmed' };
  }
}

let app;
let baseUrl;
let fakeRbac;
let fakePrisma;
let fakePayments;
let sessionService;

before(async () => {
  fakeRbac = new FakeRbacService();
  fakePrisma = new FakePrisma();
  fakePrisma.addUser(ACTIVE_USER);
  fakePayments = new FakePaymentsService();

  class TestAppModule {}
  Module({
    controllers: [PaymentsController],
    providers: [
      { provide: PaymentsService, useValue: fakePayments },
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      { provide: RbacService, useValue: fakeRbac },
      { provide: SessionService, useFactory: (p) => new SessionService(p), inject: [PRISMA_CLIENT] },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);

  app = await NestFactory.create(TestAppModule, { logger: false, rawBody: true });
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

async function initiateRequest({ cookie, origin, orderId = ORDER_ID, headers = {} } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  if (origin) h.origin = origin;
  const res = await fetch(`${baseUrl}/orders/${orderId}/payments/initiate`, { method: 'POST', headers: h });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

async function webhookRequest({ body, rawBody, signature, headers = {}, contentType = 'application/json' } = {}) {
  const h = { ...headers };
  if (contentType) h['content-type'] = contentType;
  if (signature !== undefined) h['x-signature'] = signature;
  const payload = rawBody !== undefined ? rawBody : (body !== undefined ? JSON.stringify(body) : undefined);
  const res = await fetch(`${baseUrl}/webhooks/payments`, { method: 'POST', headers: h, body: payload });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

// --- initiate ---------------------------------------------------------------

test('A8-01 initiate without session -> 401', async () => {
  const { res, json } = await initiateRequest();
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
});

test('A8-02 initiate without payment:initiate -> 403', async () => {
  const cookie = await sessionCookie();
  fakeRbac.granted = new Set();
  const { res, json } = await initiateRequest({ cookie });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
  fakeRbac.granted = new Set(['payment:initiate']);
});

test('A8-08 initiate mismatched Origin -> 403', async () => {
  const cookie = await sessionCookie();
  const { res, json } = await initiateRequest({ cookie, origin: 'http://evil.example' });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(json);
});

test('A8-07 initiate success -> 201 with checkoutUrl, amount, expiresAt', async () => {
  const cookie = await sessionCookie();
  fakePayments.initiateCalls.length = 0;
  const { res, json } = await initiateRequest({ cookie });
  assert.equal(res.status, 201);
  assert.ok(json.checkoutUrl, 'checkoutUrl present');
  assert.ok(json.checkoutUrl.startsWith('https://sim.payments.local/checkout/') || json.checkoutUrl === 'https://sim.payments.local/checkout/sim_abc');
  assert.ok(json.amount !== undefined, 'amount present');
  assert.ok(json.expiresAt !== undefined, 'expiresAt present');
  assert.ok(json.paymentId !== undefined, 'paymentId present');
  assert.ok(json.providerRef !== undefined, 'providerRef present');
  assert.ok(json.dpDeadlineAt !== undefined, 'dpDeadlineAt present');
  assert.equal(typeof json.amount, 'string');
  assert.equal(fakePayments.initiateCalls.length, 1);
  assert.equal(fakePayments.initiateCalls[0].orderId, ORDER_ID);
  assert.equal(fakePayments.initiateCalls[0].customerId, ACTIVE_USER.id, 'customerId from session');
});

// --- webhook ----------------------------------------------------------------

test('A8-03 webhook with bad signature -> 401 INVALID_SIGNATURE (service verification rejects)', async () => {
  // Real PaymentsService + fake gateway returning null; nothing else is called.
  const real = new PaymentsService({}, { provider: 'SIMULATED', verifyWebhook: () => null, async createCheckout() { throw new Error('n/a'); } }, undefined, undefined);
  await assert.rejects(
    () => real.handleWebhook(Buffer.from('{}'), 'sha256=00'),
    (err) => err instanceof HttpError && err.status === 401 && err.code === 'INVALID_SIGNATURE',
  );

});

test('A8-04 webhook without raw body -> 400', async () => {
  // No body at all.
  const res = await fetch(`${baseUrl}/webhooks/payments`, { method: 'POST', headers: { 'content-type': 'application/json' } });
  const json = await res.json().catch(() => null);
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'INVALID_REQUEST');
  assertTraceId(json);
});

test('A8-05 webhook valid -> 200 and body passed through; rawBody + signature forwarded', async () => {
  fakePayments.webhookCalls.length = 0;
  const raw = JSON.stringify({ eventId: 'e1', providerRef: 'sim_x', status: 'SUCCEEDED', amount: '50000', occurredAt: '2026-12-06T12:00:00.000Z' });
  const { res, json } = await webhookRequest({ rawBody: raw, signature: 'sha256=abc123' });
  assert.equal(res.status, 200);
  assert.deepEqual(json, { status: 'confirmed' });
  assert.equal(fakePayments.webhookCalls.length, 1);
  const call = fakePayments.webhookCalls[0];
  assert.ok(Buffer.isBuffer(call.rawBody), 'rawBody Buffer passed');
  assert.equal(call.rawBody.toString('utf8'), raw, 'raw bytes unchanged');
  assert.equal(call.signature, 'sha256=abc123');
});

test('A8-06 duplicate -> 200 {status:duplicate}', async () => {
  fakePayments.webhookResult = { status: 'duplicate' };
  const { res, json } = await webhookRequest({ rawBody: '{}', signature: 'sha256=x' });
  assert.equal(res.status, 200);
  assert.deepEqual(json, { status: 'duplicate' });
  fakePayments.webhookResult = null;
});

test('A8-webhook no session/Origin needed (public)', async () => {
  // No cookie, no Origin -> still reaches service.
  fakePayments.webhookResult = { status: 'already_processed' };
  const { res } = await webhookRequest({ rawBody: '{}', signature: 'sha256=x' });
  assert.equal(res.status, 200);
  fakePayments.webhookResult = null;
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
