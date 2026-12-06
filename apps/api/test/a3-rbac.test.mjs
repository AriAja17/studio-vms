// A3 RBAC basic tests. Service-only: no HTTP endpoint is exercised.
// Run after `npm run build`: node --test apps/api/test/a3-rbac.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { CANONICAL_CRITICAL_NAMES } = require('../dist/rbac/permission-catalog.js');
const A3_DB = 'vms_a3';

let instance;
let prisma;
let rbac;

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

async function createUser(email) {
  return prisma.user.create({
    data: {
      fullName: email.split('@')[0],
      email,
      accountStatus: 'PENDING_VERIFICATION',
    },
  });
}

async function createRole(code, permissionCodes) {
  const role = await prisma.role.create({ data: { code, name: code, isBuiltin: false } });
  for (const permissionCode of permissionCodes) {
    const permission = await prisma.permission.upsert({
      where: { code: permissionCode },
      create: { code: permissionCode, isCritical: false },
      update: {},
    });
    await prisma.rolePermission.create({
      data: { roleId: role.id, permissionId: permission.id },
    });
  }
  return role;
}

async function assignFixture(userId, roleCode) {
  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  assert.ok(role, `fixture role ${roleCode} must exist`);
  return prisma.userRole.create({ data: { userId, roleId: role.id } });
}

before(async () => {
  instance = await startPostgres();
  await resetDatabase(A3_DB, true);
  const out = execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA],
    {
      cwd: ROOT,
      env: { ...process.env, DATABASE_URL: urlFor(A3_DB) },
      encoding: 'utf8',
    },
  );
  assert.match(out, /All migrations have been successfully applied/);
  process.env.DATABASE_URL = urlFor(A3_DB);
  prisma = new PrismaClient();
  rbac = new RbacService(prisma);
  const seed = await rbac.ensureSeed();
  console.log(
    `A3_SEED roles=${seed.roles} permissions=${seed.permissions} grants=${seed.grants}`,
  );
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await resetDatabase(A3_DB, false);
  if (instance) await stopPostgres(instance);
});

test('A3-01 idempotent seed without invented grants', async () => {
  assert.deepEqual(
    (await rbac.listRoles()).map((r) => r.code).sort(),
    ['CUSTOMER', 'MANAGER', 'STAFF', 'SUPER_ADMIN'],
  );
  assert.equal((await rbac.listRoles()).every((r) => r.isBuiltin), true);
  const permissions = await rbac.listPermissions();
  assert.equal(permissions.length, 63);
  assert.equal(permissions.filter((p) => p.isCritical).length, 6);
  assert.equal(await prisma.rolePermission.count(), 0, 'seed must not create grants');
  assert.deepEqual([...CANONICAL_CRITICAL_NAMES], [
    'role:manage',
    'permission:manage',
    'user:assign_role',
    'user:deactivate',
    'user:reactivate',
    'role:rollback',
  ]);
  assert.deepEqual(await rbac.ensureSeed(), { roles: 4, permissions: 63, grants: 0 });
});

test('A3-02 multiple roles produce additive permissions, no deny override', async () => {
  const user = await createUser('a3-multi@example.test');
  await createRole('TEST_READ_A', ['role:read']);
  await createRole('TEST_READ_B', ['account:read']);
  await createRole('TEST_READ_C', ['permission:read']);
  await assignFixture(user.id, 'TEST_READ_A');
  await assignFixture(user.id, 'TEST_READ_B');
  assert.deepEqual([...(await rbac.getEffectivePermissions(user.id))].sort(), [
    'account:read',
    'role:read',
  ]);
  assert.equal(await rbac.hasPermission(user.id, 'permission:read'), false);
  assert.deepEqual((await rbac.listRoleCodesForUser(user.id)).sort(), [
    'TEST_READ_A',
    'TEST_READ_B',
  ]);
});

test('A3-03 no direct User-to-Permission assignment path', async () => {
  assert.equal(prisma.userPermission, undefined, 'no user_permission model exists');
  const source = readFileSync(resolve(ROOT, 'apps/api/src/rbac/rbac.service.ts'), 'utf8');
  assert.equal(source.includes('userPermission'), false);
  const user = await createUser('a3-norole@example.test');
  assert.equal((await rbac.getEffectivePermissions(user.id)).size, 0);
});

test('A3-04 restricted delegation denial', async () => {
  const actor = await createUser('a3-actor@example.test');
  const weak = await createUser('a3-weak@example.test');
  await createRole('TEST_ACTOR', ['user:assign-role', 'role:read', 'permission:read']);
  await createRole('TEST_TARGET_OK', ['role:read']);
  await createRole('TEST_TARGET_WIDE', ['role:read', 'permission:read', 'account:read']);
  await createRole('TEST_ARCHIVED_TARGET', ['role:read']);
  await prisma.role.update({
    where: { code: 'TEST_ARCHIVED_TARGET' },
    data: { isArchived: true },
  });
  await assignFixture(actor.id, 'TEST_ACTOR');

  await rbac.assertCanAssignRole(actor.id, 'TEST_TARGET_OK');
  await assert.rejects(
    rbac.assertCanAssignRole(actor.id, 'TEST_TARGET_WIDE'),
    /DELEGATION_DENIED/,
  );
  await assert.rejects(
    rbac.assertCanAssignRole(weak.id, 'TEST_TARGET_OK'),
    /PERMISSION_DENIED/,
  );
  await assert.rejects(
    rbac.assertCanAssignRole(actor.id, 'TEST_NONEXISTENT_TARGET'),
    /INVALID_ASSIGNMENT_TARGET/,
  );
  await assert.rejects(
    rbac.assertCanAssignRole(actor.id, 'TEST_ARCHIVED_TARGET'),
    /INVALID_ASSIGNMENT_TARGET/,
  );
});

test('A3-05 last-admin protection is a dry-run policy', async () => {
  await createRole('TEST_ADMIN', ['role:manage']);
  const admin1 = await createUser('a3-admin1@example.test');
  const admin2 = await createUser('a3-admin2@example.test');
  await assignFixture(admin1.id, 'TEST_ADMIN');
  await assignFixture(admin2.id, 'TEST_ADMIN');

  await rbac.assertLastAdminAllows({
    revokeRoles: [{ userId: admin1.id, roleCode: 'TEST_ADMIN' }],
  });
  await assert.rejects(
    rbac.assertLastAdminAllows({
      revokeRoles: [
        { userId: admin1.id, roleCode: 'TEST_ADMIN' },
        { userId: admin2.id, roleCode: 'TEST_ADMIN' },
      ],
    }),
    /LAST_ADMIN_REQUIRED/,
  );
  await assert.rejects(
    rbac.assertLastAdminAllows({
      removePermission: { roleCode: 'TEST_ADMIN', permissionCode: 'role:manage' },
    }),
    /LAST_ADMIN_REQUIRED/,
  );
});

test('A3-06 immediate effective-permission reflection after DB changes', async () => {
  const user = await createUser('a3-instant@example.test');
  const emptyRole = await createRole('TEST_EMPTY', []);
  await assignFixture(user.id, 'TEST_EMPTY');
  assert.equal(await rbac.hasPermission(user.id, 'role:read'), false);

  const permission = await prisma.permission.findUnique({ where: { code: 'role:read' } });
  await prisma.rolePermission.create({
    data: { roleId: emptyRole.id, permissionId: permission.id },
  });
  assert.equal(await rbac.hasPermission(user.id, 'role:read'), true);

  const extra = await createRole('TEST_EXTRA', ['account:read']);
  await assignFixture(user.id, 'TEST_EXTRA');
  assert.deepEqual([...(await rbac.getEffectivePermissions(user.id))].sort(), [
    'account:read',
    'role:read',
  ]);

  await prisma.userRole.update({
    where: { userId_roleId: { userId: user.id, roleId: extra.id } },
    data: { revokedAt: new Date() },
  });
  assert.equal(await rbac.hasPermission(user.id, 'account:read'), false);
});

test('A3-07 no controller or HTTP route added', async () => {
  const moduleSource = readFileSync(resolve(ROOT, 'apps/api/src/app.module.ts'), 'utf8');
  assert.equal(moduleSource.includes('Rbac'), false);
  // A4 (MVP H1, WF-19) registers an authenticated read-only RbacController for
  // MVP scope; A3 itself adds no controller. Checks below prove no @Controller
  // is added inside the A3 service/catalogue sources.
  for (const file of ['permission-catalog.ts', 'rbac.service.ts']) {
    const text = readFileSync(resolve(ROOT, 'apps/api/src/rbac', file), 'utf8');
    assert.equal(text.includes('@Controller'), false);
  }
});

test('A3-08 critical mutations fail closed', async () => {
  assert.equal(rbac.classifyCriticalChange(['role:read', 'account:read']), false);
  assert.equal(rbac.classifyCriticalChange(['role:read', 'user:assign-role']), true);
  assert.equal(rbac.classifyCriticalChange(['user:assign_role']), true);

  const before = {
    users: await prisma.user.count(),
    assignments: await prisma.userRole.count(),
    grants: await prisma.rolePermission.count(),
  };
  for (const operation of [
    () => rbac.assignRole({}),
    () => rbac.replaceRolePermissions({}),
    () => rbac.revokeRole({}),
    () => rbac.deactivateUser({}),
    () => rbac.reactivateUser({}),
  ]) {
    await assert.rejects(operation(), /CRITICAL_AUDIT_REQUIRED/);
  }
  assert.deepEqual(
    {
      users: await prisma.user.count(),
      assignments: await prisma.userRole.count(),
      grants: await prisma.rolePermission.count(),
    },
    before,
  );
});

test('A3-09 archived roles and revoked assignments yield no effective permissions', async () => {
  const user = await createUser('a3-archive@example.test');
  await createRole('TEST_ARCHIVED_MEMBER', ['account:read']);
  const active = await createRole('TEST_ACTIVE_MEMBER', ['role:read']);
  await prisma.role.update({
    where: { code: 'TEST_ARCHIVED_MEMBER' },
    data: { isArchived: true },
  });
  await assignFixture(user.id, 'TEST_ARCHIVED_MEMBER');
  await assignFixture(user.id, 'TEST_ACTIVE_MEMBER');

  assert.deepEqual([...(await rbac.getEffectivePermissions(user.id))].sort(), ['role:read']);
  assert.equal(await rbac.hasPermission(user.id, 'account:read'), false);

  await prisma.userRole.update({
    where: { userId_roleId: { userId: user.id, roleId: active.id } },
    data: { revokedAt: new Date() },
  });
  assert.equal((await rbac.getEffectivePermissions(user.id)).size, 0);
  assert.deepEqual(await rbac.listRoleCodesForUser(user.id), [], 'archived role is not listed');
});
