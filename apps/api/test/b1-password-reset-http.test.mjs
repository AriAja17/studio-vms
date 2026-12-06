// B1 (MVP H8): POST /auth/password/forgot + POST /auth/password/reset (HTTP, fakes).
// Run after `npm run build`: node --test apps/api/test/b1-password-reset-http.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { AuthController } = require('../dist/auth/auth.controller.js');
const { AccountService } = require('../dist/auth/account.service.js');
const { SessionService, SESSION_COOKIE } = require('../dist/auth/session.service.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const FORGOT_MESSAGE = 'If the account exists, instructions will be sent to the provided email address.';
const ACTIVE_USER = { id: 'user-active', fullName: 'Active', email: 'a@example.test', accountStatus: 'ACTIVE' };

class FakeAccountService {
  constructor() {
    this.forgotCalls = [];
    this.resetCalls = [];
    this.resetResult = { userId: ACTIVE_USER.id };
  }
  async requestPasswordReset(email) { this.forgotCalls.push(email); return { accepted: true }; }
  async resetPassword(token, password) { this.resetCalls.push({ token, password }); return this.resetResult; }
  async resendVerification() {}
  async registerCustomer() { return { userId: 'x', accountStatus: 'PENDING_VERIFICATION' }; }
  async verifyEmail() { return null; }
  async authenticate() { return null; }
}

class FakeSessionService {
  constructor() { this.revokedAll = []; }
  async issue() { return { rawToken: 't', expiresAt: new Date() }; }
  async validate() { return null; }
  async revoke() {}
  async revokeAllForUser(userId) { this.revokedAll.push(userId); }
}

class FakeRbacService { async hasPermission() { return false; } async getEffectivePermissions() { return new Set(); } }

class FakePrisma {
  constructor() { this.user = { findUnique: async () => null }; this.authSession = { create: async () => ({}), findFirst: async () => null, deleteMany: async () => ({ count: 0 }) }; }
}

let app; let baseUrl; let fakeAccount; let fakeSessions;

before(async () => {
  fakeAccount = new FakeAccountService();
  fakeSessions = new FakeSessionService();
  class TestAppModule {}
  Module({
    controllers: [AuthController],
    providers: [
      { provide: AccountService, useValue: fakeAccount },
      { provide: SessionService, useValue: fakeSessions },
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
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

test('B1 forgot: always 202 generic message; enumeration-safe; invalid email 400', async () => {
  const known = await request('/auth/password/forgot', { body: { email: 'a@example.test' } });
  assert.equal(known.res.status, 202);
  assert.deepEqual(known.json, { message: FORGOT_MESSAGE });

  const unknown = await request('/auth/password/forgot', { body: { email: 'nobody@example.test' } });
  assert.equal(unknown.res.status, 202);
  assert.deepEqual(unknown.json, { message: FORGOT_MESSAGE });
  assert.equal(known.text, unknown.text, 'identical body');

  const invalid = await request('/auth/password/forgot', { body: { email: 'not-an-email' } });
  assert.equal(invalid.res.status, 400);
  assert.equal(invalid.json.error.code, 'INVALID_REQUEST');

  const unknownProp = await request('/auth/password/forgot', { body: { email: 'a@example.test', extra: 1 } });
  assert.equal(unknownProp.res.status, 400);
});

test('B1 reset: invalid token -> 400 INVALID_TOKEN; success -> 200 {reset:true} + revokeAllForUser', async () => {
  fakeAccount.resetResult = null;
  const bad = await request('/auth/password/reset', { body: { token: 'nope', password: 'new-secret' } });
  assert.equal(bad.res.status, 400);
  assert.equal(bad.json.error.code, 'INVALID_TOKEN');

  fakeAccount.resetResult = { userId: ACTIVE_USER.id };
  fakeSessions.revokedAll = [];
  const ok = await request('/auth/password/reset', { body: { token: 'valid', password: 'new-secret' } });
  assert.equal(ok.res.status, 200);
  assert.deepEqual(ok.json, { reset: true });
  assert.deepEqual(fakeSessions.revokedAll, [ACTIVE_USER.id], 'all sessions revoked');

  // password non-empty <=1024; token non-empty
  const emptyPw = await request('/auth/password/reset', { body: { token: 'valid', password: '' } });
  assert.equal(emptyPw.res.status, 400);
  const longPw = await request('/auth/password/reset', { body: { token: 'valid', password: 'x'.repeat(1025) } });
  assert.equal(longPw.res.status, 400);
  const emptyToken = await request('/auth/password/reset', { body: { token: '', password: 'new-secret' } });
  assert.equal(emptyToken.res.status, 400);
  const unknownProp = await request('/auth/password/reset', { body: { token: 'valid', password: 'new-secret', extra: 1 } });
  assert.equal(unknownProp.res.status, 400);
});

test('B1 OriginGuard on controller: mismatched Origin -> 403 CSRF_ORIGIN_REJECTED', async () => {
  const r = await request('/auth/password/reset', { body: { token: 'valid', password: 'new-secret' }, origin: 'http://evil.example' });
  assert.equal(r.res.status, 403);
  assert.equal(r.json.error.code, 'CSRF_ORIGIN_REJECTED');
});
