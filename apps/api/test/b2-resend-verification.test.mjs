// B2 (MVP H8): POST /auth/verify-email/resend (HTTP fake + real service wiring checks).
// Run after `npm run build`: node --test apps/api/test/b2-resend-verification.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { AuthController } = require('../dist/auth/auth.controller.js');
const { AccountService } = require('../dist/auth/account.service.js');
const { SessionService } = require('../dist/auth/session.service.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const MESSAGE = 'If the account exists, instructions will be sent to the provided email address.';

class FakeAccountService {
  constructor() { this.resendCalls = []; }
  async resendVerification(email) { this.resendCalls.push(email); }
  async requestPasswordReset() { return { accepted: true }; }
  async resetPassword() { return null; }
  async registerCustomer() { return { userId: 'x', accountStatus: 'PENDING_VERIFICATION' }; }
  async verifyEmail() { return null; }
  async authenticate() { return null; }
}
class FakeSessionService { async issue() { return { rawToken: 't', expiresAt: new Date() }; } async validate() { return null; } async revoke() {} async revokeAllForUser() {} }
class FakeRbacService { async hasPermission() { return false; } async getEffectivePermissions() { return new Set(); } }
class FakePrisma { constructor() { this.user = { findUnique: async () => null }; this.authSession = { create: async () => ({}), findFirst: async () => null, deleteMany: async () => ({ count: 0 }) }; } }

let app; let baseUrl; let fakeAccount;

before(async () => {
  fakeAccount = new FakeAccountService();
  class TestAppModule {}
  Module({
    controllers: [AuthController],
    providers: [
      { provide: AccountService, useValue: fakeAccount },
      { provide: SessionService, useValue: new FakeSessionService() },
      { provide: RbacService, useValue: new FakeRbacService() },
      { provide: PRISMA_CLIENT, useValue: new FakePrisma() },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => { if (app) await app.close(); });

async function request(path, { method = 'POST', body, origin } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (origin) headers.origin = origin;
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

test('B2 resend: always 202 same generic message; unknown email identical; invalid email 400', async () => {
  const known = await request('/auth/verify-email/resend', { body: { email: 'pending@example.test' } });
  assert.equal(known.res.status, 202);
  assert.deepEqual(known.json, { message: MESSAGE });

  const unknown = await request('/auth/verify-email/resend', { body: { email: 'nobody@example.test' } });
  assert.equal(unknown.res.status, 202);
  assert.equal(known.text, unknown.text, 'no existence/status revealed');

  const invalid = await request('/auth/verify-email/resend', { body: { email: 'nope' } });
  assert.equal(invalid.res.status, 400);
  assert.equal(invalid.json.error.code, 'INVALID_REQUEST');

  const unknownProp = await request('/auth/verify-email/resend', { body: { email: 'a@example.test', x: 1 } });
  assert.equal(unknownProp.res.status, 400);
});

test('B2 service: real AccountService issues+delivers VERIFY_EMAIL only when PENDING_VERIFICATION', async () => {
  const { AccountService } = require('../dist/auth/account.service.js');
  const { PasswordService } = require('../dist/auth/password.service.js');

  function makeAccount(user) {
    const deliveries = [];
    const prisma = {
      user: { findUnique: async () => user },
      oneTimeToken: { create: async () => ({ id: 'tok', expiresAt: new Date() }) },
    };
    const delivery = { configured: true, async deliver(m) { deliveries.push({ ...m }); } };
    return { svc: new AccountService(prisma, new PasswordService(), delivery), deliveries };
  }

  // PENDING_VERIFICATION -> issue + deliver VERIFY_EMAIL
  const pending = makeAccount({ id: 'u1', email: 'p@example.test', accountStatus: 'PENDING_VERIFICATION' });
  await pending.svc.resendVerification('p@example.test');
  assert.equal(pending.deliveries.length, 1);
  assert.equal(pending.deliveries[0].purpose, 'VERIFY_EMAIL');
  assert.ok(pending.deliveries[0].rawToken);

  // ACTIVE -> nothing
  const active = makeAccount({ id: 'u2', email: 'a@example.test', accountStatus: 'ACTIVE' });
  await active.svc.resendVerification('a@example.test');
  assert.equal(active.deliveries.length, 0);

  // unknown -> nothing
  const unknown = makeAccount(null);
  await unknown.svc.resendVerification('nobody@example.test');
  assert.equal(unknown.deliveries.length, 0);
});

test('B2 OriginGuard: mismatched Origin -> 403', async () => {
  const r = await request('/auth/verify-email/resend', { body: { email: 'a@example.test' }, origin: 'http://evil.example' });
  assert.equal(r.res.status, 403);
  assert.equal(r.json.error.code, 'CSRF_ORIGIN_REJECTED');
});
