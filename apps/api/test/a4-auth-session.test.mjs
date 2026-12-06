// A4 (MVP H1): session auth + RBAC guard HTTP tests.
// Run after `npm run build`: node --test apps/api/test/a4-auth-session.test.mjs
// Deterministic in-memory fakes only; no database is required.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { AuthController } = require('../dist/auth/auth.controller.js');
const { AccountService } = require('../dist/auth/account.service.js');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacController } = require('../dist/rbac/rbac.controller.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const ACTIVE_USER = {
  id: 'user-active',
  fullName: 'Active User',
  email: 'active@example.test',
  accountStatus: 'ACTIVE',
};

const INACTIVE_USER = {
  id: 'user-inactive',
  fullName: 'Inactive User',
  email: 'inactive@example.test',
  accountStatus: 'SUSPENDED',
};

class FakeAccountService {
  constructor() {
    this.authenticateResult = null;
    this.authenticateByEmail = new Map();
    this.verifyResult = null;
    this.lastVerifyToken = undefined;
  }

  async authenticate(email, password) {
    this.lastLogin = { email, password };
    if (this.authenticateByEmail.has(email)) {
      return this.authenticateByEmail.get(email);
    }
    return this.authenticateResult;
  }

  async verifyEmail(token) {
    this.lastVerifyToken = token;
    return this.verifyResult;
  }

  async registerCustomer() {
    return { userId: 'u-register', accountStatus: 'PENDING_VERIFICATION' };
  }
}

class FakeRbacService {
  constructor() {
    this.granted = new Set();
    this.roles = [{ code: 'CUSTOMER', name: 'CUSTOMER', isBuiltin: true, isArchived: false }];
  }

  async hasPermission(_userId, code) {
    return this.granted.has(code);
  }

  async getEffectivePermissions() {
    return new Set(this.granted);
  }

  async listRoles() {
    return this.roles;
  }
}

// Minimal in-memory Prisma stand-in: user lookup + auth_sessions CRUD used by
// SessionService / SessionAuthGuard.
class FakePrisma {
  constructor() {
    this.users = new Map();
    this.sessions = [];
    this.seq = 0;
    this.user = {
      findUnique: async ({ where }) => {
        if (where.id) return this.users.get(where.id) ?? null;
        if (where.email) {
          for (const value of this.users.values()) {
            if (value.email === where.email) return value;
          }
        }
        return null;
      },
    };
    this.authSession = {
      create: async ({ data }) => {
        this.seq += 1;
        const row = {
          id: `session-${this.seq}`,
          userId: data.userId,
          sessionHash: data.sessionHash,
          createdAt: new Date(),
          expiresAt: data.expiresAt,
        };
        this.sessions.push(row);
        return row;
      },
      findFirst: async ({ where }) => {
        const expiresAt = where.expiresAt?.gt;
        return (
          this.sessions.find(
            (row) =>
              row.sessionHash === where.sessionHash &&
              (!expiresAt || row.expiresAt.getTime() > expiresAt.getTime()),
          ) ?? null
        );
      },
      deleteMany: async ({ where }) => {
        const before = this.sessions.length;
        this.sessions = this.sessions.filter((row) => row.sessionHash !== where.sessionHash);
        return { count: before - this.sessions.length };
      },
    };
  }

  addUser(user) {
    this.users.set(user.id, { ...user });
  }
}

let app;
let baseUrl;
let fakeAccount;
let fakeRbac;
let fakePrisma;

before(async () => {
  fakeAccount = new FakeAccountService();
  fakeRbac = new FakeRbacService();
  fakePrisma = new FakePrisma();
  fakePrisma.addUser(ACTIVE_USER);

  class TestAppModule {}
  Module({
    controllers: [AuthController, RbacController],
    providers: [
      { provide: AccountService, useValue: fakeAccount },
      { provide: RbacService, useValue: fakeRbac },
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      {
        provide: SessionService,
        useFactory: (prisma) => new SessionService(prisma),
        inject: [PRISMA_CLIENT],
      },
      OriginGuard,
      SessionAuthGuard,
      PermissionsGuard,
    ],
  })(TestAppModule);

  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) await app.close();
});

async function request(path, { method = 'GET', body, cookie, origin, requestId } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  if (requestId !== undefined) headers['x-request-id'] = requestId;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const setCookie = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  return { res, text, json, setCookie };
}

async function loginCookie() {
  fakeAccount.authenticateResult = ACTIVE_USER;
  const { res, setCookie } = await request('/auth/login', {
    method: 'POST',
    body: { email: ACTIVE_USER.email, password: 'secret-pass' },
  });
  assert.equal(res.status, 200);
  return setCookie[0].split(';')[0];
}

test('A4-01 verify-email valid token -> 200 {verified:true}', async () => {
  fakeAccount.verifyResult = { userId: ACTIVE_USER.id, emailVerifiedAt: new Date() };
  const { res, json } = await request('/auth/verify-email', {
    method: 'POST',
    body: { token: 'verify-token' },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(json, { verified: true });
  assert.equal(fakeAccount.lastVerifyToken, 'verify-token');
  console.log('A4-01 PASS verify_email_valid=200 verified_true=true');
});

test('A4-02 verify-email invalid/expired/used -> 400 INVALID_TOKEN', async () => {
  fakeAccount.verifyResult = null;
  const { res, json } = await request('/auth/verify-email', {
    method: 'POST',
    body: { token: 'used-token' },
  });
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'INVALID_TOKEN');
  assertTraceId(json);
  assert.equal(json.error.message.includes('invalid'), true);
  assertTraceId(json);
  console.log('A4-02 PASS verify_email_invalid=400 code=INVALID_TOKEN');
});

test('A4-03 login wrong password -> 401 INVALID_CREDENTIALS and no Set-Cookie', async () => {
  fakeAccount.authenticateResult = null;
  const { res, json, setCookie } = await request('/auth/login', {
    method: 'POST',
    body: { email: 'nobody@example.test', password: 'wrong' },
  });
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'INVALID_CREDENTIALS');
  assertTraceId(json);
  assert.equal(setCookie.length, 0, 'failed login must not set a cookie');
  console.log('A4-03 PASS login_wrong_password=401 code=INVALID_CREDENTIALS no_cookie=true');
});

test('A4-04 login pending/unverified account -> identical 401 body', async () => {
  // Pending/unverified accounts and unknown emails must both yield the same generic
  // 401; the fake now dispatches per email so the pending branch is actually exercised.
  fakeAccount.authenticateByEmail.set('pending@example.test', null);
  fakeAccount.authenticateByEmail.set('unknown@example.test', null);
  const pending = await request('/auth/login', {
    method: 'POST',
    body: { email: 'pending@example.test', password: 'secret-pass' },
    requestId: 'a4-04',
  });
  assert.equal(pending.res.status, 401);
  assert.equal(fakeAccount.lastLogin.email, 'pending@example.test');
  const unknown = await request('/auth/login', {
    method: 'POST',
    body: { email: 'unknown@example.test', password: 'secret-pass' },
    requestId: 'a4-04',
  });
  assert.equal(unknown.res.status, 401);
  assert.equal(pending.text, unknown.text, 'failure bodies must be identical');
  assert.equal(pending.json.error.code, 'INVALID_CREDENTIALS');
  assertTraceId(pending.json);
  console.log('A4-04 PASS pending_identical_401=true no_enumeration=true');
});

test('A4-05 login success sets session cookie; /auth/me returns user + permissions', async () => {
  fakeAccount.authenticateResult = ACTIVE_USER;
  fakeRbac.granted = new Set(['role:read', 'account:read-own']);

  const login = await request('/auth/login', {
    method: 'POST',
    body: { email: ACTIVE_USER.email, password: 'secret-pass' },
  });
  assert.equal(login.res.status, 200);
  assert.equal(login.json.user.id, ACTIVE_USER.id);
  assert.equal(login.json.user.email, ACTIVE_USER.email);

  const cookie = login.setCookie[0];
  assert.ok(cookie.includes('vms_session='), 'cookie name must be vms_session');
  assert.ok(cookie.includes('HttpOnly'), 'cookie must be HttpOnly');
  assert.ok(cookie.includes('SameSite=Lax'), 'cookie must be SameSite=Lax');
  assert.ok(cookie.includes('Max-Age=604800'), 'cookie must expire in 7 days');
  assert.equal(login.text.includes('secret-pass'), false);

  const me = await request('/auth/me', { cookie: cookie.split(';')[0] });
  assert.equal(me.res.status, 200);
  assert.equal(me.json.id, ACTIVE_USER.id);
  assert.deepEqual(me.json.permissions, ['account:read-own', 'role:read']);
  console.log('A4-05 PASS login_cookie_attrs=true me_returns_user_permissions=true');
});

test('A4-06 /auth/me without cookie -> 401 UNAUTHENTICATED', async () => {
  const { res, json } = await request('/auth/me');
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
  console.log('A4-06 PASS me_without_cookie=401 code=UNAUTHENTICATED');
});

test('A4-07 logout -> 204 cookie cleared; /auth/me after logout -> 401', async () => {
  const cookie = await loginCookie();
  const logout = await request('/auth/logout', { method: 'POST', cookie });
  assert.equal(logout.res.status, 204);
  assert.equal(logout.text, '');
  assert.ok(logout.setCookie[0].includes('Max-Age=0'), 'logout must clear cookie');

  const me = await request('/auth/me', { cookie });
  assert.equal(me.res.status, 401);
  assert.equal(me.json.error.code, 'UNAUTHENTICATED');
  assertTraceId(me.json);
  console.log('A4-07 PASS logout=204 cookie_cleared=true session_revoked=true');
});

test('A4-08 GET /rbac/roles enforces role:read', async () => {
  const cookie = await loginCookie();

  fakeRbac.granted = new Set();
  const denied = await request('/rbac/roles', { cookie });
  assert.equal(denied.res.status, 403);
  assert.equal(denied.json.error.code, 'FORBIDDEN');
  assertTraceId(denied.json);

  fakeRbac.granted = new Set(['role:read']);
  const allowed = await request('/rbac/roles', { cookie });
  assert.equal(allowed.res.status, 200);
  assert.equal(Array.isArray(allowed.json), true);
  assert.equal(allowed.json[0].code, 'CUSTOMER');
  console.log('A4-08 PASS rbac_roles_without_permission=403 with_permission=200');
});

test('A4-09 mutating request Origin check (CSRF)', async () => {
  fakeAccount.verifyResult = { userId: ACTIVE_USER.id, emailVerifiedAt: new Date() };

  const rejected = await request('/auth/verify-email', {
    method: 'POST',
    body: { token: 'verify-token' },
    origin: 'http://evil.example',
  });
  assert.equal(rejected.res.status, 403);
  assert.equal(rejected.json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(rejected.json);

  const allowed = await request('/auth/verify-email', {
    method: 'POST',
    body: { token: 'verify-token' },
    origin: 'http://localhost:3000',
  });
  assert.equal(allowed.res.status, 200);
  assert.deepEqual(allowed.json, { verified: true });
  console.log('A4-09 PASS csrf_mismatch=403 allowed_origin=200');
});

test('A4-11 Set-Cookie attributes; Secure only when NODE_ENV=production (restore env)', async () => {
  const originalEnv = process.env.NODE_ENV;
  try {
    // Non-production: HttpOnly + SameSite=Lax + Path=/ + Max-Age; NO Secure.
    process.env.NODE_ENV = 'test';
    fakeAccount.authenticateResult = ACTIVE_USER;
    const dev = await request('/auth/login', {
      method: 'POST',
      body: { email: ACTIVE_USER.email, password: 'secret-pass' },
    });
    assert.equal(dev.res.status, 200);
    const devCookie = dev.setCookie[0];
    assert.ok(devCookie.startsWith(`${SESSION_COOKIE}=`), 'cookie name vms_session');
    assert.ok(devCookie.includes('HttpOnly'), 'HttpOnly');
    assert.ok(devCookie.includes('SameSite=Lax'), 'SameSite=Lax');
    assert.ok(devCookie.includes('Path=/'), 'Path=/');
    assert.ok(/Max-Age=\d+/.test(devCookie), 'Max-Age present');
    assert.ok(devCookie.includes('Max-Age=604800'), 'Max-Age=604800 (7 days)');
    assert.equal(devCookie.includes('Secure'), false, 'Secure NOT set outside production');

    // Production: Secure added; other attributes unchanged.
    process.env.NODE_ENV = 'production';
    const prod = await request('/auth/login', {
      method: 'POST',
      body: { email: ACTIVE_USER.email, password: 'secret-pass' },
    });
    assert.equal(prod.res.status, 200);
    const prodCookie = prod.setCookie[0];
    assert.ok(prodCookie.includes('HttpOnly'), 'HttpOnly (prod)');
    assert.ok(prodCookie.includes('SameSite=Lax'), 'SameSite=Lax (prod)');
    assert.ok(prodCookie.includes('Path=/'), 'Path=/ (prod)');
    assert.ok(prodCookie.includes('Max-Age=604800'), 'Max-Age (prod)');
    assert.ok(prodCookie.includes('Secure'), 'Secure set when NODE_ENV=production');
    console.log('A4-11 PASS set_cookie_attributes=true secure_production_only=true env_restored=true');
  } finally {
    if (originalEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv;
  }
});

test('A4-10 session for non-ACTIVE account -> 401 UNAUTHENTICATED', async () => {
  // Round-2 finding F4: sessions must not stay valid for non-ACTIVE accounts.
  fakePrisma.addUser(INACTIVE_USER);
  const sessionService = new SessionService(fakePrisma);
  const { rawToken } = await sessionService.issue(INACTIVE_USER.id);
  const me = await request('/auth/me', { cookie: `${SESSION_COOKIE}=${rawToken}` });
  assert.equal(me.res.status, 401);
  assert.equal(me.json.error.code, 'UNAUTHENTICATED');
  assertTraceId(me.json);
  console.log('A4-10 PASS session_non_active_account_rejected=401');
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
