// B1 (MVP H8): real Postgres reset + sessions revoked. Embedded Postgres.
// Run after `npm run build`: node --test apps/api/test/b1-password-reset-db.test.mjs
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

const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { AuthController } = require('../dist/auth/auth.controller.js');
const { AccountService } = require('../dist/auth/account.service.js');
const { PasswordService } = require('../dist/auth/password.service.js');
const { SessionService } = require('../dist/auth/session.service.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const DB = 'vms_b1';
const EMAIL = `b1-${randomUUID()}@example.test`;
const ORIGINAL_PASSWORD = 'B1-' + randomUUID();
const NEW_PASSWORD = 'B1-new-' + randomUUID();

class FakeTokenDelivery {
  constructor() { this.configured = true; this.deliveries = []; }
  async deliver(message) { this.deliveries.push({ ...message }); }
}

let instance; let prisma; let app; let baseUrl; let accountService; let sessionService; let tokenDelivery;
let savedDatabaseUrl; let savedNodeEnv;

function urlFor(database) { const u = new URL(config().url); u.pathname = `/${database}`; return u.toString(); }

async function adminClient() {
  const u = new URL(config().url);
  return new pg.Client({ host: '127.0.0.1', port: config().port, user: config().user, password: decodeURIComponent(u.password), database: 'postgres' });
}

async function resetDatabase(database, create) {
  const admin = await adminClient(); await admin.connect();
  try {
    await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [database]);
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    if (create) await admin.query(`CREATE DATABASE "${database}"`);
  } finally { await admin.end(); }
}

before(async () => {
  savedDatabaseUrl = process.env.DATABASE_URL; savedNodeEnv = process.env.NODE_ENV;
  instance = await startPostgres();
  const url = urlFor(DB);
  await resetDatabase(DB, true);
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  tokenDelivery = new FakeTokenDelivery();
  accountService = new AccountService(prisma, new PasswordService(), tokenDelivery);
  sessionService = new SessionService(prisma);

  class TestAppModule {}
  Module({
    controllers: [AuthController],
    providers: [
      { provide: PRISMA_CLIENT, useValue: prisma },
      { provide: AccountService, useValue: accountService },
      { provide: SessionService, useValue: sessionService },
      { provide: RbacService, useValue: { hasPermission: async () => false, getEffectivePermissions: async () => new Set() } },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) await app.close();
  if (prisma) await prisma.$disconnect();
  await resetDatabase(DB, false);
  if (instance) await stopPostgres(instance);
  if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = savedDatabaseUrl;
  if (savedNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = savedNodeEnv;
});

test('B1 DB: forgot issues RESET_PASSWORD; reset changes password + revokes ALL sessions', async () => {
  // create user
  const passwords = new PasswordService();
  const user = await prisma.user.create({
    data: {
      fullName: 'B1 User', email: EMAIL, passwordHash: await passwords.hash(ORIGINAL_PASSWORD),
      accountStatus: 'ACTIVE', emailVerifiedAt: new Date(), phone: null,
    },
  });

  // forgot -> 202 always; capture delivered reset token
  const forgotRes = await fetch(`${baseUrl}/auth/password/forgot`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL }),
  });
  assert.equal(forgotRes.status, 202);
  const resetMsg = tokenDelivery.deliveries.filter((d) => d.purpose === 'RESET_PASSWORD').at(-1);
  assert.ok(resetMsg?.rawToken, 'reset token delivered');

  // unknown email also 202 (enumeration safe)
  const unknown = await fetch(`${baseUrl}/auth/password/forgot`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `nope-${randomUUID()}@example.test` }) });
  assert.equal(unknown.status, 202);

  // create two sessions
  const s1 = await sessionService.issue(user.id);
  const s2 = await sessionService.issue(user.id);
  assert.equal(await prisma.authSession.count({ where: { userId: user.id } }), 2);

  // invalid token -> 400 INVALID_TOKEN; sessions untouched
  const bad = await fetch(`${baseUrl}/auth/password/reset`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'bogus', password: NEW_PASSWORD }) });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'INVALID_TOKEN');
  assert.equal(await prisma.authSession.count({ where: { userId: user.id } }), 2);

  // real reset
  const resetRes = await fetch(`${baseUrl}/auth/password/reset`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: resetMsg.rawToken, password: NEW_PASSWORD }) });
  assert.equal(resetRes.status, 200);
  assert.deepEqual(await resetRes.json(), { reset: true });

  // password actually changed
  assert.equal(await accountService.authenticate(EMAIL, NEW_PASSWORD).then((u) => !!u), true);
  assert.equal(await accountService.authenticate(EMAIL, ORIGINAL_PASSWORD).then((u) => !!u), false);

  // ALL auth sessions revoked
  assert.equal(await prisma.authSession.count({ where: { userId: user.id } }), 0, 'all sessions revoked');
  assert.equal(await sessionService.validate(s1.rawToken), null);
  assert.equal(await sessionService.validate(s2.rawToken), null);

  // token single-use: second reset with same token -> 400 INVALID_TOKEN
  const reuse = await fetch(`${baseUrl}/auth/password/reset`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: resetMsg.rawToken, password: NEW_PASSWORD }) });
  assert.equal(reuse.status, 400);
  assert.equal((await reuse.json()).error.code, 'INVALID_TOKEN');
});
