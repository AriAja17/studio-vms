// A2 account foundation tests. Service-only: no HTTP endpoint is exercised.
// Run after `npm run build`: node --test apps/api/test/a2-account.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const { AccountService } = require('../dist/auth/account.service.js');
const {
  NoopTokenDelivery,
  UnconfiguredTokenDelivery,
  TOKEN_DELIVERY_NOT_CONFIGURED,
  assertTokenDeliveryConfigured,
} = require('../dist/auth/token-delivery.js');
const { EMAIL_DELIVERY_FAILED } = require('../dist/auth/smtp-token-delivery.js');
const A2_DB = 'vms_a2';

let instance;
let prisma;
let accounts;
let delivery;

const hashOf = (raw) => createHash('sha256').update(raw).digest('hex');

class FakeTokenDelivery {
  constructor() {
    this.messages = [];
  }

  deliver(message) {
    // Test-only internal boundary. Captures raw token without exposing it via
    // account operation results.
    this.messages.push({ ...message });
  }

  clear() {
    this.messages.length = 0;
  }

  latest(purpose, userId) {
    for (let i = this.messages.length - 1; i >= 0; i -= 1) {
      const message = this.messages[i];
      if (message.purpose === purpose && (!userId || message.userId === userId)) return message;
    }
    return null;
  }
}

function assertNoRawTokenInResult(result, rawTokens) {
  const serialized = JSON.stringify(result);
  for (const raw of rawTokens.filter(Boolean)) {
    assert.equal(serialized.includes(raw), false, 'raw token must not appear in safe result');
  }
  assert.equal('verificationToken' in (result ?? {}), false);
  assert.equal('passwordSetupToken' in (result ?? {}), false);
  assert.equal('resetToken' in (result ?? {}), false);
  assert.equal('tokens' in (result ?? {}), false);
  assert.equal('tokenHash' in (result ?? {}), false);
}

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
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    if (create) await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }
}

async function captureConsole(run) {
  const logs = [];
  const originals = {
    log: console.log,
    info: console.info,
    warn: console.warn,
    error: console.error,
  };
  for (const name of Object.keys(originals)) {
    console[name] = (...args) => {
      logs.push(args.map((v) => String(v)).join(' '));
    };
  }
  try {
    const value = await run();
    return { value, logs };
  } finally {
    Object.assign(console, originals);
  }
}

before(async () => {
  instance = await startPostgres();
  const url = urlFor(A2_DB);
  await resetDatabase(A2_DB, true);
  const out = execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' },
  );
  assert.match(out, /All migrations have been successfully applied/);
  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();
  delivery = new FakeTokenDelivery();
  accounts = new AccountService(prisma, undefined, delivery);
  console.log(`A2_MIGRATE_DEPLOY: ${out.includes('4 migrations') ? '4 migrations applied' : 'deploy ok'}`);
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A2_DB, false);
  if (instance) await stopPostgres(instance);
});

test('A2-01 registration stores only hashes and verification is single-use (WF-16)', async () => {
  const controllerSrc = resolve(ROOT, 'apps/api/src/auth/auth.controller.ts');
  assert.equal(existsSync(controllerSrc), true, 'auth controller scaffold must exist');
  const controllerText = readFileSync(controllerSrc, 'utf8');
  const methods = controllerText.match(/@(Get|Post|Put|Patch|Delete|All|Head|Options)\(/g) ?? [];
  // B3-INC-03 exposed only POST /auth/register; MVP H1 (WF-18/WF-19, A4) added
  // POST /auth/verify-email, POST /auth/login, POST /auth/logout and GET /auth/me
  // in auth.controller.ts (asserted here); the guarded RBAC example surface is
  // covered by apps/api/test/a4-auth-session.test.mjs (A4-08).
  assert.deepEqual(
    methods,
    ['@Post(', '@Post(', '@Post(', '@Post(', '@Post(', '@Post(', '@Post(', '@Get('],
    'B3-INC-03 + MVP H1 A4 + H8 B1/B2: register/verify-email(+resend)/password(forgot+reset)/login/logout POST + me GET',
  );
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 One', email: ' A2-One@Example.test ', password: 'first-secret', phone: '111',
  });
  assert.equal(registration.accountStatus, 'PENDING_VERIFICATION');
  const delivered = delivery.latest('VERIFY_EMAIL', registration.userId);
  assert.ok(delivered?.rawToken, 'raw token is available only via internal delivery boundary');
  assertNoRawTokenInResult(registration, [delivered.rawToken]);

  const before = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(before.email, 'a2-one@example.test');
  assert.equal(before.accountStatus, 'PENDING_VERIFICATION');
  assert.equal(before.emailVerifiedAt, null);
  assert.match(before.passwordHash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(before.passwordHash.includes('first-secret'), false);

  const token = await prisma.oneTimeToken.findFirst({
    where: { userId: registration.userId, type: 'VERIFY_EMAIL' },
  });
  assert.equal(token.tokenHash, hashOf(delivered.rawToken));
  assert.notEqual(token.tokenHash, delivered.rawToken);
  const lifetime = token.expiresAt.getTime() - token.createdAt.getTime();
  assert.ok(lifetime >= 24 * 60 * 60 * 1000 - 2000 && lifetime <= 24 * 60 * 60 * 1000 + 2000);

  const verified = await accounts.verifyEmail(delivered.rawToken);
  assert.ok(verified);
  assert.equal(verified.userId, registration.userId);
  assert.ok(verified.emailVerifiedAt instanceof Date);
  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.ok(after.emailVerifiedAt);
  assert.equal(after.accountStatus, 'ACTIVE', 'WF-16: pending customer becomes ACTIVE on successful verification');
  assert.equal(after.emailVerifiedAt.toISOString(), verified.emailVerifiedAt.toISOString());
  const consumed = await prisma.oneTimeToken.findFirst({
    where: { userId: registration.userId, type: 'VERIFY_EMAIL' },
  });
  assert.ok(consumed.usedAt, 'verification token must be consumed atomically with activation');

  assert.equal(await accounts.verifyEmail(delivered.rawToken), null, 'single use');
  const afterReplay = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(afterReplay.accountStatus, 'ACTIVE');
  assert.equal(afterReplay.emailVerifiedAt.toISOString(), after.emailVerifiedAt.toISOString());
  assert.equal(await accounts.verifyPassword(registration.userId, 'first-secret'), true);
  assert.equal(await accounts.verifyPassword(registration.userId, 'wrong'), false);
  console.log('A2-01 PASS hash_only=true expiry_24h=true single_use=true wf16_active_transition=true atomic_consume=true safe_result=true');
});

test('A2-02 assisted find-or-create is service-only and password setup is single-use', async () => {
  delivery.clear();
  const first = await accounts.findOrCreateAssistedCustomer({
    fullName: 'A2 Two', email: 'a2-two@example.test', phone: '222',
  });
  assert.equal(first.created, true);
  assert.equal(first.accountStatus, 'PENDING_VERIFICATION');
  const verifyMsg = delivery.latest('VERIFY_EMAIL', first.userId);
  const setupMsg = delivery.latest('SET_PASSWORD', first.userId);
  assert.ok(verifyMsg?.rawToken);
  assert.ok(setupMsg?.rawToken);
  assertNoRawTokenInResult(first, [verifyMsg.rawToken, setupMsg.rawToken]);

  const user = await prisma.user.findUnique({ where: { id: first.userId } });
  assert.equal(user.passwordHash, null, 'Staff must not create a password');

  const second = await accounts.findOrCreateAssistedCustomer({
    fullName: 'Different Name', email: 'A2-TWO@example.test',
  });
  assert.equal(second.created, false);
  assert.equal(second.userId, first.userId);
  assert.equal(second.accountStatus, 'PENDING_VERIFICATION');
  assertNoRawTokenInResult(second, [verifyMsg.rawToken, setupMsg.rawToken]);
  assert.equal(await prisma.user.count({ where: { email: 'a2-two@example.test' } }), 1);

  const setup = await accounts.setupPassword(setupMsg.rawToken, 'setup-secret');
  assert.ok(setup);
  assert.equal(await accounts.verifyPassword(first.userId, 'setup-secret'), true);
  assert.equal(await accounts.setupPassword(setupMsg.rawToken, 'other-secret'), null);
  console.log('A2-02 PASS assisted_service_only=true idempotent=true setup_single_use=true safe_result=true');
});

test('A2-03 concurrent password reset consumption yields exactly one winner', async () => {
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Three', email: 'a2-three@example.test', password: 'old-secret',
  });
  const registrationVerify = delivery.latest('VERIFY_EMAIL', registration.userId);
  const request = await accounts.requestPasswordReset('a2-three@example.test');
  assert.deepEqual(request, { accepted: true }, 'reset request returns safe shape only');
  const resetMsg = delivery.latest('RESET_PASSWORD', registration.userId);
  assert.ok(resetMsg?.rawToken);
  assertNoRawTokenInResult(request, [resetMsg.rawToken, registrationVerify?.rawToken]);

  const results = await Promise.allSettled([
    accounts.resetPassword(resetMsg.rawToken, 'new-pass-a'),
    accounts.resetPassword(resetMsg.rawToken, 'new-pass-b'),
  ]);
  const winners = results.filter((r) => r.status === 'fulfilled' && r.value).length;
  assert.equal(winners, 1, 'only one concurrent consumption may win');
  const passwordChanged = (await accounts.verifyPassword(registration.userId, 'new-pass-a'))
    || (await accounts.verifyPassword(registration.userId, 'new-pass-b'));
  assert.equal(passwordChanged, true);
  const used = await prisma.oneTimeToken.count({
    where: { tokenHash: hashOf(resetMsg.rawToken), usedAt: { not: null } },
  });
  assert.equal(used, 1);
  console.log('A2-03 PASS concurrent_winners=1 used_once=true safe_result=true');
});

test('A2-04 expired tokens and unknown emails stay safe and enumeration-free', async () => {
  delivery.clear();
  const unknown = await accounts.requestPasswordReset('nobody-a2@example.test');
  assert.deepEqual(unknown, { accepted: true }, 'no token and no existence leak');
  assert.equal(delivery.latest('RESET_PASSWORD'), null);

  const registration = await accounts.registerCustomer({
    fullName: 'A2 Four', email: 'a2-four@example.test', password: 'original-secret',
  });
  const verifyMsg = delivery.latest('VERIFY_EMAIL', registration.userId);
  const rawExpired = `expired-${randomUUID()}`;
  await prisma.oneTimeToken.create({
    data: {
      type: 'VERIFY_EMAIL',
      tokenHash: hashOf(rawExpired),
      userId: registration.userId,
      expiresAt: new Date(Date.now() - 1000),
    },
  });
  assert.equal(await accounts.verifyEmail(rawExpired), null, 'expired token must fail');
  const afterExpired = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(afterExpired.emailVerifiedAt, null);
  assert.equal(afterExpired.accountStatus, 'PENDING_VERIFICATION', 'expired token must not activate account');

  assert.equal(await accounts.verifyEmail(`invalid-${randomUUID()}`), null, 'invalid token must fail');
  const afterInvalid = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(afterInvalid.emailVerifiedAt, null);
  assert.equal(afterInvalid.accountStatus, 'PENDING_VERIFICATION', 'invalid token must not activate account');

  await assert.rejects(() => accounts.setupPassword('unused-token', '   '), /INVALID_PASSWORD/);
  assertNoRawTokenInResult(registration, [verifyMsg?.rawToken]);
  console.log('A2-04 PASS expired_rejected=true invalid_rejected=true enumeration_safe=true input_guard=true safe_result=true');
});

test('A2-05 safe result shapes never expose raw tokens or hashes', async () => {
  delivery.clear();
  const { value: reg, logs: regLogs } = await captureConsole(() =>
    accounts.registerCustomer({
      fullName: 'A2 Five', email: 'a2-five@example.test', password: 'safe-secret',
    }),
  );
  const verifyMsg = delivery.latest('VERIFY_EMAIL', reg.userId);
  assert.deepEqual(Object.keys(reg).sort(), ['accountStatus', 'userId']);
  assertNoRawTokenInResult(reg, [verifyMsg.rawToken]);

  delivery.clear();
  const { value: assisted, logs: assistedLogs } = await captureConsole(() =>
    accounts.findOrCreateAssistedCustomer({
      fullName: 'A2 Six', email: 'a2-six@example.test', phone: '666',
    }),
  );
  const assistedVerify = delivery.latest('VERIFY_EMAIL', assisted.userId);
  const assistedSetup = delivery.latest('SET_PASSWORD', assisted.userId);
  assert.deepEqual(Object.keys(assisted).sort(), ['accountStatus', 'created', 'userId']);
  assertNoRawTokenInResult(assisted, [assistedVerify.rawToken, assistedSetup.rawToken]);

  const { value: existingReset, logs: existingResetLogs } = await captureConsole(() =>
    accounts.requestPasswordReset('a2-five@example.test'),
  );
  const resetMsg = delivery.latest('RESET_PASSWORD', reg.userId);
  const { value: unknownReset, logs: unknownResetLogs } = await captureConsole(() =>
    accounts.requestPasswordReset('no-such-a2-user@example.test'),
  );
  assert.deepEqual(existingReset, { accepted: true });
  assert.deepEqual(unknownReset, { accepted: true });
  assert.deepEqual(Object.keys(existingReset), Object.keys(unknownReset));
  assertNoRawTokenInResult(existingReset, [resetMsg.rawToken]);
  assertNoRawTokenInResult(unknownReset, [resetMsg.rawToken]);

  const allLogs = [...regLogs, ...assistedLogs, ...existingResetLogs, ...unknownResetLogs].join('\n');
  for (const raw of [verifyMsg.rawToken, assistedVerify.rawToken, assistedSetup.rawToken, resetMsg.rawToken]) {
    assert.equal(allLogs.includes(raw), false, 'raw token must not appear in logs');
  }

  const rows = await prisma.oneTimeToken.findMany({
    where: { userId: { in: [reg.userId, assisted.userId] } },
    select: { tokenHash: true, type: true },
  });
  assert.ok(rows.length >= 3);
  for (const row of rows) {
    assert.match(row.tokenHash, /^[0-9a-f]{64}$/);
  }
  console.log('A2-05 PASS safe_shapes=true no_raw_token_in_logs=true hash_only_db=true');
});

test('A2-06 delivery boundary receives intended internal token data', async () => {
  delivery.clear();
  const reg = await accounts.registerCustomer({
    fullName: 'A2 Seven', email: 'a2-seven@example.test', password: 'delivery-secret',
  });
  const verify = delivery.latest('VERIFY_EMAIL', reg.userId);
  assert.equal(verify.email, 'a2-seven@example.test');
  assert.equal(verify.purpose, 'VERIFY_EMAIL');
  assert.ok(verify.expiresAt instanceof Date);

  delivery.clear();
  const assisted = await accounts.findOrCreateAssistedCustomer({
    fullName: 'A2 Eight', email: 'a2-eight@example.test',
  });
  const messages = delivery.messages.filter((m) => m.userId === assisted.userId);
  assert.deepEqual(messages.map((m) => m.purpose).sort(), ['SET_PASSWORD', 'VERIFY_EMAIL']);
  for (const message of messages) {
    assert.equal(message.email, 'a2-eight@example.test');
    assert.match(message.rawToken, /^[A-Za-z0-9_-]+$/);
    assert.equal(await prisma.oneTimeToken.count({ where: { tokenHash: hashOf(message.rawToken) } }), 1);
  }

  delivery.clear();
  await accounts.requestPasswordReset('a2-seven@example.test');
  const reset = delivery.latest('RESET_PASSWORD', reg.userId);
  assert.equal(reset.email, 'a2-seven@example.test');
  assert.equal(reset.purpose, 'RESET_PASSWORD');
  console.log('A2-06 PASS delivery_boundary=true intended_purpose=true');
});

// --- A2-B1 correction tests (delivery safety) ---

test('A2-07 unconfigured delivery is fail-closed (no silent noop)', async () => {
  assert.throws(
    () => new AccountService(prisma),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.throws(
    () => new AccountService(prisma, undefined, undefined),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.throws(
    () => new AccountService(prisma, undefined, null),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.throws(
    () => new AccountService(prisma, undefined, new UnconfiguredTokenDelivery()),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.throws(
    () => assertTokenDeliveryConfigured(undefined),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.throws(
    () => assertTokenDeliveryConfigured(new UnconfiguredTokenDelivery()),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  console.log('A2-07 PASS unconfigured_delivery_fail_closed=true no_silent_noop=true');
});

test('A2-08 register/assisted/reset fail closed before side effects when delivery unconfigured', async () => {
  // Defense-in-depth: method-level guard prevents token-issuing operations even
  // if construction guard were bypassed. No account/token side effects allowed.
  const svc = new AccountService(prisma, undefined, delivery);
  svc.delivery = new UnconfiguredTokenDelivery();

  const usersBefore = await prisma.user.count();
  const tokensBefore = await prisma.oneTimeToken.count();

  await assert.rejects(
    () => svc.registerCustomer({ fullName: 'Nope', email: 'nope-reg@example.test', password: 'secret-pass' }),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.equal(await prisma.user.count(), usersBefore, 'registration must not create user when delivery unconfigured');
  assert.equal(await prisma.oneTimeToken.count(), tokensBefore, 'registration must not issue token when delivery unconfigured');

  await assert.rejects(
    () => svc.findOrCreateAssistedCustomer({ fullName: 'Nope', email: 'nope-assisted@example.test' }),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.equal(await prisma.user.count(), usersBefore, 'assisted creation must not create user when delivery unconfigured');
  assert.equal(await prisma.oneTimeToken.count(), tokensBefore, 'assisted creation must not issue tokens when delivery unconfigured');

  // For reset: existing user should not get a reset token issued.
  const existing = await prisma.user.findFirst({ where: { email: 'a2-one@example.test' } });
  assert.ok(existing, 'fixture user from A2-01 must exist');
  const existingTokensBefore = await prisma.oneTimeToken.count({ where: { userId: existing.id, type: 'RESET_PASSWORD' } });
  await assert.rejects(
    () => svc.requestPasswordReset('a2-one@example.test'),
    (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED,
  );
  assert.equal(
    await prisma.oneTimeToken.count({ where: { userId: existing.id, type: 'RESET_PASSWORD' } }),
    existingTokensBefore,
    'password reset must not issue token when delivery unconfigured',
  );

  // No silent "accepted" success result was returned (the calls threw).
  console.log('A2-08 PASS register_blocked=true assisted_blocked=true reset_blocked=true no_partial_side_effects=true');
});

test('A2-09 explicit delivery adapters: Fake works; Noop is opt-in non-delivering', async () => {
  // Explicit FakeTokenDelivery continues to work (also proven by A2-01..A2-06).
  const fake = new FakeTokenDelivery();
  const svcFake = new AccountService(prisma, undefined, fake);
  const reg = await svcFake.registerCustomer({
    fullName: 'A2 Nine', email: 'a2-nine@example.test', password: 'fake-secret',
  });
  const msg = fake.latest('VERIFY_EMAIL', reg.userId);
  assert.ok(msg?.rawToken);
  assert.equal(msg.email, 'a2-nine@example.test');
  assertNoRawTokenInResult(reg, [msg.rawToken]);

  // Explicit NoopTokenDelivery is opt-in and clearly documented as non-delivering.
  // It must be passed explicitly; constructor accepts it (configured opt-in).
  const noop = new NoopTokenDelivery();
  assert.equal(noop.configured, true, 'NoopTokenDelivery is an explicit configured opt-in');
  const svcNoop = new AccountService(prisma, undefined, noop);
  const regNoop = await svcNoop.registerCustomer({
    fullName: 'A2 Ten', email: 'a2-ten@example.test', password: 'noop-secret',
  });
  // Service still returns safe result shape (no raw token leak), but no delivery occurred.
  assert.deepEqual(Object.keys(regNoop).sort(), ['accountStatus', 'userId']);
  assertNoRawTokenInResult(regNoop, []);
  // Token was issued in DB (explicit noop means "accept discard") - this proves opt-in is explicit
  // and non-delivering; the adapter itself is the documented non-delivering choice.
  const noopToken = await prisma.oneTimeToken.findFirst({
    where: { userId: regNoop.userId, type: 'VERIFY_EMAIL' },
  });
  assert.ok(noopToken, 'token record exists; NoopTokenDelivery explicitly discards delivery only');
  console.log('A2-09 PASS fake_delivery_works=true noop_explicit_opt_in=true noop_non_delivering=true');
});

test('A2-10 password reset stays enumeration-safe when delivery fails for known account', async () => {
  class FailingDelivery {
    constructor(errorMessage) { this.errorMessage = errorMessage; this.calls = []; }
    deliver(message) { this.calls.push({ ...message }); throw new Error(this.errorMessage); }
  }

  // Existing account with successful delivery (control)
  delivery.clear();
  const ok = await accounts.requestPasswordReset('a2-one@example.test');
  const okMsg = delivery.latest('RESET_PASSWORD');

  // Unknown account
  delivery.clear();
  const unknown = await accounts.requestPasswordReset('nobody-enum@example.test');

  // Existing account with EMAIL_DELIVERY_FAILED
  const failing = new FailingDelivery(EMAIL_DELIVERY_FAILED);
  const svcFail = new AccountService(prisma, undefined, failing);
  const beforeTokens = await prisma.oneTimeToken.count({ where: { type: 'RESET_PASSWORD' } });
  const { value: failed, logs } = await captureConsole(() =>
    svcFail.requestPasswordReset('a2-one@example.test'),
  );
  const afterTokens = await prisma.oneTimeToken.count({ where: { type: 'RESET_PASSWORD' } });

  // Identical safe result shape in all three cases
  assert.deepEqual(ok, { accepted: true });
  assert.deepEqual(unknown, { accepted: true });
  assert.deepEqual(failed, { accepted: true });
  assert.deepEqual(Object.keys(ok), Object.keys(unknown));
  assert.deepEqual(Object.keys(unknown), Object.keys(failed));

  // Token was issued for the known-account failing case (delivery failed after issuance) but
  // the caller receives the same safe accepted shape (no enumeration/oracle).
  assert.equal(afterTokens, beforeTokens + 1, 'token issuance occurred before delivery attempt');
  assert.equal(failing.calls.length, 1);
  assert.equal(failing.calls[0].purpose, 'RESET_PASSWORD');
  assert.equal(failing.calls[0].email, 'a2-one@example.test');

  // Sanitized internal operational signal only (stable code), no sensitive data.
  const signalLines = logs.filter((l) => l.includes('PASSWORD_RESET_DELIVERY_FAILED'));
  assert.equal(signalLines.length >= 1, true, 'sanitized operational signal must be emitted');
  for (const line of logs) {
    assert.equal(line.includes('a2-one@example.test'), false, 'signal/log must not contain email');
    assert.equal(line.includes(failing.calls[0].rawToken), false, 'signal/log must not contain raw token');
    assert.equal(line.includes(okMsg?.rawToken ?? '__none__'), false, 'signal/log must not contain raw token');
  }
  // The emitted signal is a stable code only.
  assert.equal(signalLines.some((l) => l.includes('"code":"PASSWORD_RESET_DELIVERY_FAILED"')), true);

  // Unrelated errors must not be swallowed.
  class BrokenDelivery {
    deliver() { throw new Error('UNRELATED_BUG'); }
  }
  const svcBroken = new AccountService(prisma, undefined, new BrokenDelivery());
  await assert.rejects(
    () => svcBroken.requestPasswordReset('a2-one@example.test'),
    (e) => e instanceof Error && e.message === 'UNRELATED_BUG',
  );

  console.log('A2-10 PASS reset_enumeration_safe_on_delivery_failure=true identical_shape=true sanitized_signal=true unrelated_not_swallowed=true');
});

test('A2-11 non-pending account cannot be activated by verification token (WF-16)', async () => {
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Eleven', email: 'a2-eleven@example.test', password: 'eleven-secret',
  });
  const delivered = delivery.latest('VERIFY_EMAIL', registration.userId);
  assert.ok(delivered?.rawToken);

  // Simulate a non-pending lifecycle state (test-only arbitrary value; no
  // deactivated/reactivation lifecycle is implemented in this increment).
  await prisma.user.update({
    where: { id: registration.userId },
    data: { accountStatus: 'DEACTIVATED_TEST_ONLY', emailVerifiedAt: null },
  });

  const result = await accounts.verifyEmail(delivered.rawToken);
  assert.equal(result, null, 'non-pending account must not be activated');
  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(after.accountStatus, 'DEACTIVATED_TEST_ONLY', 'status must not be overwritten');
  assert.equal(after.emailVerifiedAt, null, 'emailVerifiedAt must not be set for non-pending account');

  const token = await prisma.oneTimeToken.findFirst({
    where: { tokenHash: hashOf(delivered.rawToken), type: 'VERIFY_EMAIL' },
  });
  assert.equal(token.usedAt, null, 'token must not be consumed when account is not eligible');
  console.log('A2-11 PASS non_pending_not_activated=true status_not_overwritten=true token_not_burned=true');
});

test('A2-12 already-active account is not reactivated/overwritten by a valid token (WF-16)', async () => {
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Twelve', email: 'a2-twelve@example.test', password: 'twelve-secret',
  });
  const firstToken = delivery.latest('VERIFY_EMAIL', registration.userId).rawToken;
  const firstVerify = await accounts.verifyEmail(firstToken);
  assert.ok(firstVerify);
  const active = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(active.accountStatus, 'ACTIVE');
  const firstVerifiedAt = active.emailVerifiedAt;
  assert.ok(firstVerifiedAt);

  // Manually issue another valid verification token for the now-ACTIVE account.
  const rawSecond = `second-${randomUUID()}`;
  await prisma.oneTimeToken.create({
    data: {
      type: 'VERIFY_EMAIL',
      tokenHash: hashOf(rawSecond),
      userId: registration.userId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const secondResult = await accounts.verifyEmail(rawSecond);
  assert.equal(secondResult, null, 'already-active account must not be re-verified/overwritten');
  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(after.accountStatus, 'ACTIVE');
  assert.equal(after.emailVerifiedAt.toISOString(), firstVerifiedAt.toISOString());
  const secondToken = await prisma.oneTimeToken.findFirst({ where: { tokenHash: hashOf(rawSecond) } });
  assert.equal(secondToken.usedAt, null, 'token for non-pending account must not be consumed');
  console.log('A2-12 PASS already_active_not_overwritten=true timestamp_preserved=true token_not_burned=true');
});

test('A2-13 concurrent verification yields exactly one winner and consistent ACTIVE state (WF-16)', async () => {
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Thirteen', email: 'a2-thirteen@example.test', password: 'thirteen-secret',
  });
  const delivered = delivery.latest('VERIFY_EMAIL', registration.userId);
  assert.ok(delivered?.rawToken);

  const results = await Promise.allSettled([
    accounts.verifyEmail(delivered.rawToken),
    accounts.verifyEmail(delivered.rawToken),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(rejected.length, 0, `unexpected rejection: ${rejected.map((r) => r.reason?.message).join(',')}`);
  const winners = fulfilled.filter((r) => r.value !== null);
  const losers = fulfilled.filter((r) => r.value === null);
  assert.equal(winners.length, 1, 'exactly one concurrent verification must succeed');
  assert.equal(losers.length, 1, 'the other concurrent attempt must fail safely');

  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(after.accountStatus, 'ACTIVE');
  assert.ok(after.emailVerifiedAt);
  const usedCount = await prisma.oneTimeToken.count({
    where: { tokenHash: hashOf(delivered.rawToken), type: 'VERIFY_EMAIL', usedAt: { not: null } },
  });
  assert.equal(usedCount, 1, 'token must be consumed exactly once');
  console.log('A2-13 PASS concurrent_winner=1 active_state_consistent=true token_used_once=true');
});

test('A2-14 verification does not mutate unrelated fields or create side effects (WF-16)', async () => {
  delivery.clear();
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Fourteen', email: 'a2-fourteen@example.test', password: 'fourteen-secret', phone: '1414',
  });
  const before = await prisma.user.findUnique({ where: { id: registration.userId } });
  const tokenCountBefore = await prisma.oneTimeToken.count();
  const delivered = delivery.latest('VERIFY_EMAIL', registration.userId);

  const verified = await accounts.verifyEmail(delivered.rawToken);
  assert.ok(verified);

  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(after.fullName, before.fullName);
  assert.equal(after.email, before.email);
  assert.equal(after.phone, before.phone);
  assert.equal(after.passwordHash, before.passwordHash);
  assert.equal(after.locale, before.locale);
  assert.equal(after.accountStatus, 'ACTIVE');
  assert.ok(after.emailVerifiedAt);
  // No new tokens issued by verification itself.
  assert.equal(await prisma.oneTimeToken.count(), tokenCountBefore);
  console.log('A2-14 PASS no_unrelated_mutation=true no_new_tokens=true');
});

test('A2-15 authenticate eligibility guards: only eligible ACTIVE+verified accounts authenticate', async () => {
  // Round-2 finding F2: service-level proof that authenticate() enforces the
  // ACTIVE + emailVerifiedAt + password guards and returns null for every failure.
  assert.equal(
    await accounts.authenticate('no-such-a2-user@example.test', 'whatever-secret'),
    null,
    'unknown email must yield generic null',
  );

  const pendingUser = await prisma.user.findFirst({ where: { email: 'a2-two@example.test' } });
  assert.ok(pendingUser, 'pending fixture user must exist');
  assert.equal(pendingUser.accountStatus, 'PENDING_VERIFICATION');
  assert.equal(
    await accounts.authenticate('a2-two@example.test', 'whatever-secret'),
    null,
    'pending/unverified account must yield generic null',
  );

  const eligible = await accounts.authenticate('a2-one@example.test', 'first-secret');
  assert.ok(eligible, 'eligible ACTIVE+verified account must authenticate');
  assert.equal(eligible.accountStatus, 'ACTIVE');
  assert.equal(
    await accounts.authenticate('a2-one@example.test', 'wrong-secret'),
    null,
    'wrong password must yield generic null',
  );
  console.log('A2-15 PASS authenticate_eligibility=true pending_null=true unknown_null=true wrong_password_null=true');
});
