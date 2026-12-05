// A2a account foundation tests. Service-only: no HTTP endpoint is exercised.
// Run after `npm run build`: node --test apps/api/test/a2-account.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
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
const A2_DB = 'vms_a2';

let instance;
let prisma;
let accounts;

const hashOf = (raw) => createHash('sha256').update(raw).digest('hex');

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
  accounts = new AccountService(prisma);
  console.log(`A2_MIGRATE_DEPLOY: ${out.includes('4 migrations') ? '4 migrations applied' : 'deploy ok'}`);
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A2_DB, false);
  if (instance) await stopPostgres(instance);
});

test('A2-01 registration stores only hashes and verification is single-use', async () => {
  assert.equal(existsSync(resolve(ROOT, 'apps/api/src/auth/auth.controller.ts')), false,
    'A2a must not expose HTTP controllers');
  const registration = await accounts.registerCustomer({
    fullName: 'A2 One', email: ' A2-One@Example.test ', password: 'first-secret', phone: '111',
  });
  assert.ok(registration.verificationToken, 'raw token is available internally only');

  const before = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(before.email, 'a2-one@example.test');
  assert.equal(before.accountStatus, 'PENDING_VERIFICATION');
  assert.equal(before.emailVerifiedAt, null);
  assert.match(before.passwordHash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(before.passwordHash.includes('first-secret'), false);

  const token = await prisma.oneTimeToken.findFirst({
    where: { userId: registration.userId, type: 'VERIFY_EMAIL' },
  });
  assert.equal(token.tokenHash, hashOf(registration.verificationToken));
  assert.notEqual(token.tokenHash, registration.verificationToken);
  const lifetime = token.expiresAt.getTime() - token.createdAt.getTime();
  assert.ok(lifetime >= 24 * 60 * 60 * 1000 - 2000 && lifetime <= 24 * 60 * 60 * 1000 + 2000);

  const verified = await accounts.verifyEmail(registration.verificationToken);
  assert.ok(verified);
  const after = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.ok(after.emailVerifiedAt);
  assert.equal(after.accountStatus, 'PENDING_VERIFICATION', 'no new account status value');
  assert.equal(await accounts.verifyEmail(registration.verificationToken), null, 'single use');
  assert.equal(await accounts.verifyPassword(registration.userId, 'first-secret'), true);
  assert.equal(await accounts.verifyPassword(registration.userId, 'wrong'), false);
  console.log('A2-01 PASS hash_only=true expiry_24h=true single_use=true no_status_invention=true');
});

test('A2-02 assisted find-or-create is service-only and password setup is single-use', async () => {
  const first = await accounts.findOrCreateAssistedCustomer({
    fullName: 'A2 Two', email: 'a2-two@example.test', phone: '222',
  });
  assert.equal(first.created, true);
  assert.equal(first.accountStatus, 'PENDING_VERIFICATION');
  const user = await prisma.user.findUnique({ where: { id: first.userId } });
  assert.equal(user.passwordHash, null, 'Staff must not create a password');

  const second = await accounts.findOrCreateAssistedCustomer({
    fullName: 'Different Name', email: 'A2-TWO@example.test',
  });
  assert.equal(second.created, false);
  assert.equal(second.userId, first.userId);
  assert.equal(second.tokens, null);
  assert.equal(await prisma.user.count({ where: { email: 'a2-two@example.test' } }), 1);

  const setup = await accounts.setupPassword(first.tokens.passwordSetup, 'setup-secret');
  assert.ok(setup);
  assert.equal(await accounts.verifyPassword(first.userId, 'setup-secret'), true);
  assert.equal(await accounts.setupPassword(first.tokens.passwordSetup, 'other-secret'), null);
  console.log('A2-02 PASS assisted_service_only=true idempotent=true setup_single_use=true');
});

test('A2-03 concurrent password reset consumption yields exactly one winner', async () => {
  const registration = await accounts.registerCustomer({
    fullName: 'A2 Three', email: 'a2-three@example.test', password: 'old-secret',
  });
  const request = await accounts.requestPasswordReset('a2-three@example.test');
  assert.equal(request.accepted, true);
  assert.ok(request.resetToken);

  const results = await Promise.allSettled([
    accounts.resetPassword(request.resetToken, 'new-pass-a'),
    accounts.resetPassword(request.resetToken, 'new-pass-b'),
  ]);
  const winners = results.filter((r) => r.status === 'fulfilled' && r.value).length;
  assert.equal(winners, 1, 'only one concurrent consumption may win');
  const passwordChanged = (await accounts.verifyPassword(registration.userId, 'new-pass-a'))
    || (await accounts.verifyPassword(registration.userId, 'new-pass-b'));
  assert.equal(passwordChanged, true);
  const used = await prisma.oneTimeToken.count({
    where: { tokenHash: hashOf(request.resetToken), usedAt: { not: null } },
  });
  assert.equal(used, 1);
  console.log('A2-03 PASS concurrent_winners=1 used_once=true');
});

test('A2-04 expired tokens and unknown emails stay safe and enumeration-free', async () => {
  const unknown = await accounts.requestPasswordReset('nobody-a2@example.test');
  assert.deepEqual(unknown, { accepted: true }, 'no token and no existence leak');

  const registration = await accounts.registerCustomer({
    fullName: 'A2 Four', email: 'a2-four@example.test', password: 'original-secret',
  });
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
  const user = await prisma.user.findUnique({ where: { id: registration.userId } });
  assert.equal(user.emailVerifiedAt, null);
  await assert.rejects(() => accounts.setupPassword('unused-token', '   '), /INVALID_PASSWORD/);
  console.log('A2-04 PASS expired_rejected=true enumeration_safe=true input_guard=true');
});
