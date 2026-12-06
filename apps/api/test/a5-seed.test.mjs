// A5 (MVP H2): seed idempotency tests (embedded Postgres).
// Run after `npm run build`: node --test apps/api/test/a5-seed.test.mjs
// Fresh `vms_a5` database; `prisma migrate deploy`; run seed.mjs twice.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const SEED = resolve(ROOT, 'apps/api/prisma/seed.mjs');
const A5_DB = 'vms_a5';

let instance;
let prisma;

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

function runSeed(url) {
  return execFileSync(process.execPath, [SEED], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: url },
    encoding: 'utf8',
  });
}

async function counts() {
  return {
    studios: await prisma.studio.count(),
    equipment: await prisma.equipment.count(),
    users: await prisma.user.count(),
    roles: await prisma.role.count(),
    hours: await prisma.studioOperatingHour.count(),
    userRoles: await prisma.userRole.count(),
    rolePermissions: await prisma.rolePermission.count(),
  };
}

before(async () => {
  instance = await startPostgres();
  const url = urlFor(A5_DB);
  await resetDatabase(A5_DB, true);
  const out = execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' },
  );
  assert.match(out, /All migrations have been successfully applied/);
  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A5_DB, false);
  if (instance) await stopPostgres(instance);
});

test('A5-SEED-01 seed twice -> counts stable; no role_permissions; no passwords logged', async () => {
  const url = urlFor(A5_DB);

  const out1 = runSeed(url);
  const after1 = await counts();
  console.log(`PASS seed_run1 studios=${after1.studios} equipment=${after1.equipment} users=${after1.users} roles=${after1.roles} hours=${after1.hours} user_roles=${after1.userRoles}`);

  const out2 = runSeed(url);
  const after2 = await counts();
  console.log(`PASS seed_run2 studios=${after2.studios} equipment=${after2.equipment} users=${after2.users} roles=${after2.roles} hours=${after2.hours} user_roles=${after2.userRoles}`);

  // Summary line, no password anywhere in output.
  assert.match(out1, /SEED OK studios=3 equipment=5 users=4/);
  assert.match(out2, /SEED OK studios=3 equipment=5 users=4/);
  assert.equal(out1.includes('Demo1234!'), false, 'no password in seed output');
  assert.equal(out2.includes('Demo1234!'), false, 'no password in seed output');

  // After run 1.
  assert.equal(after1.studios, 3);
  assert.equal(after1.equipment, 5);
  assert.equal(after1.users, 4);
  assert.equal(after1.roles, 4);
  assert.equal(after1.hours, 20); // Melodi 7 + Harmoni 7 + Ritme 6
  assert.equal(after1.userRoles, 4);
  assert.equal(after1.rolePermissions, 0, 'no role_permissions grants');

  // After run 2: unchanged (idempotent).
  assert.deepEqual(after2, after1);
  assert.equal(after2.hours, after1.hours, 'studio_operating_hours unchanged');
  assert.equal(after2.userRoles, after1.userRoles, 'user_roles unchanged');

  // Demo users sanity (no secrets asserted).
  const roles = await prisma.role.findMany({ orderBy: { code: 'asc' }, select: { code: true, isBuiltin: true } });
  assert.deepEqual(roles.map((r) => r.code), ['CUSTOMER', 'MANAGER', 'STAFF', 'SUPER_ADMIN']);
  assert.equal(roles.every((r) => r.isBuiltin === true), true);

  // Operating hours ordered + correct wall-clock (Studio Melodi Mon 09:00-21:00).
  const hours = await prisma.studioOperatingHour.findMany({
    where: { studioId: 'a5a00001-0000-4000-8000-000000000001' },
    orderBy: { dayOfWeek: 'asc' },
  });
  assert.equal(hours.length, 7);
  const monday = hours.find((h) => h.dayOfWeek === 1);
  assert.ok(monday);
  assert.equal(monday.opensAt.toISOString().slice(11, 16), '09:00');
  assert.equal(monday.closesAt.toISOString().slice(11, 16), '21:00');

  console.log('PASS A5-SEED-01 idempotent counts stable; no grants; no passwords in log');
});
