// A5 (MVP H2): seed idempotency tests (embedded Postgres).
// Run after `npm run build`: node --test apps/api/test/a5-seed.test.mjs
// Fresh `vms_a5` database; `prisma migrate deploy`; run seed.mjs twice.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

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
    orders: await prisma.order.count(),
    childBookings: await prisma.childBooking.count(),
    priceSnapshots: await prisma.priceSnapshot.count(),
    reservations: await prisma.resourceReservation.count(),
    paymentAttempts: await prisma.paymentAttempt.count(),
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

// WF-21 demo role grants (seed.mjs DEMO_ROLE_GRANTS): exact expected counts.
const EXPECTED_GRANTS = 38; // SUPER_ADMIN 8 + MANAGER 12 + STAFF 8 + CUSTOMER 10

// Sorted permission codes granted to one role.
async function rolePermissionCodes(roleCode) {
  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true } });
  assert.ok(role, `role ${roleCode} must exist`);
  const grants = await prisma.rolePermission.findMany({ where: { roleId: role.id }, select: { permissionId: true } });
  if (grants.length === 0) return [];
  const permissions = await prisma.permission.findMany({
    where: { id: { in: grants.map((g) => g.permissionId) } },
    select: { code: true },
  });
  return permissions.map((p) => p.code).sort();
}

test('A5-SEED-01 seed twice -> counts stable; WF-21 demo role grants; no passwords logged', async () => {
  const url = urlFor(A5_DB);

  const out1 = runSeed(url);
  const after1 = await counts();
  console.log(`PASS seed_run1 studios=${after1.studios} equipment=${after1.equipment} users=${after1.users} roles=${after1.roles} hours=${after1.hours} user_roles=${after1.userRoles} role_permissions=${after1.rolePermissions}`);

  const out2 = runSeed(url);
  const after2 = await counts();
  console.log(`PASS seed_run2 studios=${after2.studios} equipment=${after2.equipment} users=${after2.users} roles=${after2.roles} hours=${after2.hours} user_roles=${after2.userRoles} role_permissions=${after2.rolePermissions}`);

  // Summary line incl. real grant count, no password anywhere in output.
  assert.match(out1, /SEED OK studios=3 equipment=5 users=4 grants=38 bookings=4/);
  assert.match(out2, /SEED OK studios=3 equipment=5 users=4 grants=38 bookings=4/);
  assert.equal(out1.includes('Demo1234!'), false, 'no password in seed output');
  assert.equal(out2.includes('Demo1234!'), false, 'no password in seed output');

  // After run 1.
  assert.equal(after1.studios, 3);
  assert.equal(after1.equipment, 5);
  assert.equal(after1.users, 4);
  assert.equal(after1.roles, 4);
  assert.equal(after1.hours, 20); // Melodi 7 + Harmoni 7 + Ritme 6
  assert.equal(after1.userRoles, 4);
  assert.equal(after1.rolePermissions, EXPECTED_GRANTS, 'WF-21 demo role_permissions grants');

  // A10 (MVP H7): demo bookings for demo customer (fixed UUIDs; no PENDING_PAYMENT).
  assert.equal(after1.orders, 4, '4 demo orders');
  // H8: no PENDING_PAYMENT order for the demo customer (one-pending rule).
  const pendingDemo = await prisma.order.count({
    where: { customerId: 'a5a00004-0000-4000-8000-000000000004', status: 'PENDING_PAYMENT' },
  });
  assert.equal(pendingDemo, 0, 'no PENDING_PAYMENT order for demo customer');
  assert.equal(after1.childBookings, 4, '4 demo child bookings');
  assert.equal(after1.priceSnapshots, 4, '4 price snapshots');
  assert.equal(after1.reservations, 4, '4 reservations (recreated per run)');
  assert.equal(after1.paymentAttempts, 4, '4 payment attempts');

  // After run 2: unchanged (idempotent).
  assert.deepEqual(after2, after1);
  assert.equal(after2.hours, after1.hours, 'studio_operating_hours unchanged');
  assert.equal(after2.userRoles, after1.userRoles, 'user_roles unchanged');
  assert.equal(
    after2.rolePermissions,
    after1.rolePermissions,
    'role_permissions count unchanged after run 2 (no duplicates)',
  );

  // WF-21 specific grants per role.
  const manager = await rolePermissionCodes('MANAGER');
  assert.ok(manager.includes('studio:create'), 'MANAGER has studio:create');
  assert.ok(manager.includes('equipment:manage'), 'MANAGER has equipment:manage');
  assert.equal(manager.includes('role:manage'), false, 'MANAGER NOT role:manage');

  const staff = await rolePermissionCodes('STAFF');
  assert.ok(staff.includes('operations:checkin:validate'), 'STAFF has operations:checkin:validate');
  assert.equal(staff.includes('equipment:manage'), false, 'STAFF NOT equipment:manage');

  const customer = await rolePermissionCodes('CUSTOMER');
  assert.ok(customer.includes('booking:cancel:own'), 'CUSTOMER has booking:cancel:own');
  assert.equal(customer.includes('studio:create'), false, 'CUSTOMER NOT studio:create');

  const superAdmin = await rolePermissionCodes('SUPER_ADMIN');
  assert.ok(superAdmin.includes('role:read'), 'SUPER_ADMIN has role:read');
  assert.equal(superAdmin.includes('role:manage'), false, 'SUPER_ADMIN NOT role:manage');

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

  console.log('PASS A5-SEED-01 idempotent counts stable; WF-21 grants; no passwords in log');
});
