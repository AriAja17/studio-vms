// B3-INC-03: Customer registration HTTP endpoint tests.
// Run after `npm run build`: node --test apps/api/test/a2-b3-register-http.test.mjs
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
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { RbacController } = require('../dist/rbac/rbac.controller.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { validateRegisterCustomerDto } = require('../dist/auth/register-customer.dto.js');

const GENERIC_REGISTER_RESPONSE = {
  message:
    'Your request has been received. If further action is available, instructions will be sent to the provided email address.',
};

class FakeAccountService {
  constructor() {
    this.calls = [];
    this.result = { userId: 'user-1', accountStatus: 'PENDING_VERIFICATION' };
    this.error = null;
  }

  async registerCustomer(input) {
    this.calls.push(input);
    if (this.error) throw this.error;
    return this.result;
  }
}

function makePrismaUniqueError(target = ['email']) {
  const err = new Error('Unique constraint failed');
  err.code = 'P2002';
  err.meta = { target };
  return err;
}

async function captureConsole(run) {
  const logs = [];
  const originals = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  for (const name of Object.keys(originals)) {
    console[name] = (...args) => logs.push(args.map((v) => String(v)).join(' '));
  }
  try {
    const value = await run();
    return { value, logs };
  } finally {
    Object.assign(console, originals);
  }
}

let app;
let baseUrl;
let fake;

before(async () => {
  fake = new FakeAccountService();

  class FakeRbacLike { async hasPermission() { return true; } async getEffectivePermissions() { return new Set(); } async listRoles() { return []; } }
  class FakePrismaLike { authSession = { create: async () => ({}), findFirst: async () => null, deleteMany: async () => ({ count: 0 }) }; user = { findUnique: async () => null }; }

  class TestAppModule {}
  Module({
    controllers: [AuthController, RbacController],
    providers: [
      { provide: AccountService, useValue: fake },
      { provide: RbacService, useValue: new FakeRbacLike() },
      { provide: PRISMA_CLIENT, useValue: new FakePrismaLike() },
      { provide: SessionService, useFactory: (prisma) => new SessionService(prisma), inject: [PRISMA_CLIENT] },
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

async function postRegister(body) {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

test('B3-INC-03 register success returns generic 202 response and delegates to AccountService', async () => {
  fake.calls = [];
  fake.error = null;
  fake.result = { userId: 'user-1', accountStatus: 'PENDING_VERIFICATION' };

  const { res, json, text } = await postRegister({
    fullName: 'Test User',
    email: 'test@example.test',
    password: 'secret-pass',
    phone: '08123',
  });

  assert.equal(res.status, 202);
  assert.deepEqual(json, GENERIC_REGISTER_RESPONSE);
  assert.equal(text.includes('user-1'), false, 'must not expose internal userId');
  assert.equal(text.includes('PENDING_VERIFICATION'), false, 'must not expose accountStatus');
  assert.equal(text.includes('token'), false);
  assert.equal(text.includes('passwordHash'), false);

  assert.equal(fake.calls.length, 1);
  assert.deepEqual(fake.calls[0], {
    fullName: 'Test User',
    email: 'test@example.test',
    password: 'secret-pass',
    phone: '08123',
  });
  console.log('B3-INC-03 PASS success=202 generic_body=true delegates=true no_userid_no_status=true');
});

test('B3-INC-03 rejects missing/invalid fields without calling service (phone mandatory)', async () => {
  const cases = [
    {},
    { email: 'a@b.test', password: 'x', phone: '1' },
    { fullName: 'A', password: 'x', phone: '1' },
    { fullName: 'A', email: 'a@b.test', phone: '1' },
    { fullName: 'A', email: 'a@b.test', password: 'x' }, // missing phone
    { fullName: 'A', email: 'a@b.test', password: 'x', phone: '' },
    { fullName: 'A', email: 'a@b.test', password: 'x', phone: '   ' },
    { fullName: 'A', email: 'a@b.test', password: 'x', phone: 123 },
    { fullName: '', email: 'a@b.test', password: 'x', phone: '1' },
    { fullName: 'A', email: 'not-an-email', password: 'x', phone: '1' },
    { fullName: 'A', email: 'a@b.test', password: '', phone: '1' },
    [],
  ];

  for (const body of cases) {
    fake.calls = [];
    fake.error = null;
    const { res, text } = await postRegister(body);
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
    assert.equal(fake.calls.length, 0, `service must not be called for ${JSON.stringify(body)}`);
    assert.equal(text.includes('passwordHash'), false);
  }

  // Non-object JSON body is rejected before controller by body parser; still must not call service.
  fake.calls = [];
  fake.error = null;
  const nullBody = await postRegister(null);
  assert.equal(nullBody.res.status, 400);
  assert.equal(fake.calls.length, 0);
  console.log('B3-INC-03 PASS invalid_requests_rejected=true phone_mandatory=true service_not_called=true');
});

test('B3-INC-03 rejects unknown fields and does not forward them', async () => {
  fake.calls = [];
  fake.error = null;

  const { res } = await postRegister({
    fullName: 'Test User',
    email: 'test@example.test',
    password: 'secret-pass',
    phone: '08123',
    role: 'ADMIN',
  });

  assert.equal(res.status, 400);
  assert.equal(fake.calls.length, 0);
  console.log('B3-INC-03 PASS unknown_fields_rejected=true');
});

test('B3-INC-03 duplicate email returns identical generic 202 response (enumeration-safe)', async () => {
  fake.calls = [];
  fake.error = null;
  fake.result = { userId: 'user-1', accountStatus: 'PENDING_VERIFICATION' };

  const success = await postRegister({
    fullName: 'Test User',
    email: 'new@example.test',
    password: 'secret-pass',
    phone: '08123',
  });

  fake.calls = [];
  fake.error = makePrismaUniqueError(['email']);
  const duplicate = await postRegister({
    fullName: 'Test User',
    email: 'existing@example.test',
    password: 'secret-pass',
    phone: '08123',
  });

  assert.equal(success.res.status, 202);
  assert.equal(duplicate.res.status, 202);
  assert.equal(success.text, duplicate.text, 'success and duplicate response bodies must be byte-for-byte identical');
  assert.deepEqual(duplicate.json, GENERIC_REGISTER_RESPONSE);
  assert.equal(duplicate.text.includes('P2002'), false);
  assert.equal(duplicate.text.includes('Unique constraint'), false);
  assert.equal(duplicate.text.includes('existing@example.test'), false);
  assert.equal(duplicate.text.includes('accountStatus'), false);
  assert.equal(duplicate.text.includes('userId'), false);
  console.log('B3-INC-03 PASS duplicate_status_202=true duplicate_body_identical=true no_enumeration_oracle=true');
});

test('B3-INC-03 non-email P2002 is not silently suppressed as duplicate', async () => {
  fake.calls = [];
  fake.error = makePrismaUniqueError(['some_other_unique_field']);

  const { res, text } = await postRegister({
    fullName: 'Test User',
    email: 'test@example.test',
    password: 'secret-pass',
    phone: '08123',
  });

  assert.equal(res.status, 500);
  assert.equal(text.includes('P2002'), false);
  assert.equal(text.includes('some_other_unique_field'), false);
  console.log('B3-INC-03 PASS non_email_p2002_not_suppressed=true');
});

test('B3-INC-03 SMTP send failure returns generic 202 (no oracle) with sanitized operational signal', async () => {
  fake.calls = [];
  fake.error = new Error('EMAIL_DELIVERY_FAILED');

  const { value, logs } = await captureConsole(() =>
    postRegister({
      fullName: 'Test User',
      email: 'test@example.test',
      password: 'secret-pass',
      phone: '08123',
    }),
  );
  const { res, json, text } = value;

  assert.equal(res.status, 202);
  assert.deepEqual(json, GENERIC_REGISTER_RESPONSE);
  assert.equal(text.includes('EMAIL_DELIVERY_FAILED'), false);
  assert.equal(text.includes('test@example.test'), false);
  assert.equal(text.includes('secret-pass'), false);
  assert.equal(text.includes('stack'), false);

  const signalLines = logs.filter((l) => l.includes('REGISTER_DELIVERY_FAILED'));
  assert.equal(signalLines.length >= 1, true, 'sanitized operational signal must be emitted');
  assert.equal(signalLines.some((l) => l.includes('"code":"REGISTER_DELIVERY_FAILED"')), true);
  for (const line of logs) {
    assert.equal(line.includes('test@example.test'), false);
    assert.equal(line.includes('secret-pass'), false);
  }
  console.log('B3-INC-03 PASS delivery_failure_generic_202=true no_oracle=true sanitized_signal=true');
});

test('B3-INC-03 TOKEN_DELIVERY_NOT_CONFIGURED remains fail-closed (not oracle) and does not leak internals', async () => {
  fake.calls = [];
  fake.error = new Error('TOKEN_DELIVERY_NOT_CONFIGURED');

  const { res, text } = await postRegister({
    fullName: 'Test User',
    email: 'test@example.test',
    password: 'secret-pass',
    phone: '08123',
  });

  // Config failure happens before uniqueness side effects; same for all requests (not an oracle).
  assert.equal(res.status, 500);
  assert.equal(text.includes('TOKEN_DELIVERY_NOT_CONFIGURED'), false);
  assert.equal(text.includes('stack'), false);
  console.log('B3-INC-03 PASS delivery_not_configured_fail_closed=true no_internal_leak=true');
});

test('B3-INC-03 DTO validation enforces mandatory phone and basic shape only (no new password policy)', () => {
  const ok = validateRegisterCustomerDto({
    fullName: 'A',
    email: 'a@b.test',
    password: 'x',
    phone: '1',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.phone, '1');

  const missingPhone = validateRegisterCustomerDto({
    fullName: 'A',
    email: 'a@b.test',
    password: 'x',
  });
  assert.equal(missingPhone.ok, false);
  assert.equal(missingPhone.code, 'INVALID_PHONE');

  const longPwd = validateRegisterCustomerDto({
    fullName: 'A',
    email: 'a@b.test',
    password: 'p'.repeat(1025),
    phone: '1',
  });
  assert.equal(longPwd.ok, false);

  const shortPwd = validateRegisterCustomerDto({
    fullName: 'A',
    email: 'a@b.test',
    password: '1',
    phone: '1',
  });
  assert.equal(shortPwd.ok, true, 'must not introduce new min-complexity policy');

  console.log('B3-INC-03 PASS dto_phone_mandatory=true no_new_password_policy=true');
});
