// A3a audit minimum tests. Local-only, disposable databases, real migrations.
// Run after `npm run build`: node --test apps/api/test/a3a-audit.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const MIGRATIONS = resolve(ROOT, 'apps/api/prisma/migrations');
const MIGRATION_LOCK = resolve(MIGRATIONS, 'migration_lock.toml');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { AuditService, AUDIT_ACTIONS, redactSummary } = require('../dist/audit/audit.service.js');

const MIGRATIONS_PRE_A4 = [
  '20261204000000_db09_db10_spike',
  '20261205000000_oi26_db09_upgrade',
  '20261205010000_a1_core_foundation',
  '20261205020000_a2_account_foundation',
  '20261205030000_a3a_audit_minimum',
];
const AUDIT_DB = 'vms_a3a';
const UPGRADE_DB = 'vms_a3a_upgrade';
const ISOLATED_DBS = ['vms_a3a_last_admin', 'vms_a3a_concurrent'];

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

async function recreateDatabase(database) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }
}

async function dropDatabase(database) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
  } finally {
    await admin.end();
  }
}

function deploy(schemaPath, databaseUrl) {
  return execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', schemaPath],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8' },
  );
}

function makeMigrationDir(names) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-vms-a3a-'));
  const dirMigrations = join(dir, 'migrations');
  mkdirSync(dirMigrations, { recursive: true });
  copyFileSync(MIGRATION_LOCK, join(dirMigrations, 'migration_lock.toml'));
  for (const name of names) {
    const target = join(dirMigrations, name);
    mkdirSync(target, { recursive: true });
    copyFileSync(resolve(MIGRATIONS, name, 'migration.sql'), join(target, 'migration.sql'));
  }
  copyFileSync(SCHEMA, join(dir, 'schema.prisma'));
  return dir;
}

// A dedicated fresh DB keeps last-admin assertions free of admins created by
// earlier tests in this file.
async function freshService(database) {
  await recreateDatabase(database);
  const out = deploy(SCHEMA, urlFor(database));
  assert.match(out, /All migrations have been successfully applied/);
  const client = new PrismaClient({ datasources: { db: { url: urlFor(database) } } });
  const service = new RbacService(client);
  const seed = await service.ensureSeed();
  assert.equal(seed.grants, 0);
  return { client, service };
}

async function createUser(email, db = prisma) {
  return db.user.create({
    data: { fullName: email.split('@')[0], email, accountStatus: 'PENDING_VERIFICATION' },
  });
}

async function createRole(code, permissionCodes, db = prisma) {
  const role = await db.role.create({ data: { code, name: code, isBuiltin: false } });
  for (const permissionCode of permissionCodes) {
    const permission = await db.permission.upsert({
      where: { code: permissionCode },
      create: { code: permissionCode, isCritical: false },
      update: {},
    });
    await db.rolePermission.create({
      data: { roleId: role.id, permissionId: permission.id },
    });
  }
  return role;
}

async function assignFixture(userId, roleCode, db = prisma) {
  const role = await db.role.findUnique({ where: { code: roleCode } });
  assert.ok(role, `fixture role ${roleCode} must exist`);
  return db.userRole.create({ data: { userId, roleId: role.id } });
}

async function appendAudit(correlationId, beforeAfter) {
  return prisma.$transaction((tx) =>
    new AuditService(tx).append({
      correlationId,
      actorType: 'USER',
      actorId: randomUUID(),
      action: AUDIT_ACTIONS.ROLE_ASSIGNED,
      targetType: 'USER',
      targetId: randomUUID(),
      beforeAfter,
    }),
  );
}

before(async () => {
  instance = await startPostgres();
  await recreateDatabase(AUDIT_DB);
  const out = deploy(SCHEMA, urlFor(AUDIT_DB));
  assert.match(out, /All migrations have been successfully applied/);
  process.env.DATABASE_URL = urlFor(AUDIT_DB);
  prisma = new PrismaClient();
  rbac = new RbacService(prisma);
  const seed = await rbac.ensureSeed();
  console.log(`A3A_SEED roles=${seed.roles} permissions=${seed.permissions} grants=${seed.grants}`);
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  await dropDatabase(AUDIT_DB);
  await dropDatabase(UPGRADE_DB);
  for (const database of ISOLATED_DBS) await dropDatabase(database);
  if (instance) await stopPostgres(instance);
});

test('A3A-01 fresh deploy creates the audit table, columns, index and all on-disk migrations', async () => {
  const pool = new pg.Pool({ connectionString: urlFor(AUDIT_DB), max: 4 });
  const migrations = await pool.query(
    'SELECT migration_name FROM _prisma_migrations ORDER BY migration_name',
  );
  // Every migration directory on disk is applied (no hardcoded count).
  const onDiskMigrations = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const appliedMigrations = migrations.rows.map((row) => row.migration_name).sort();
  assert.equal(migrations.rowCount, onDiskMigrations.length);
  assert.deepEqual(appliedMigrations, onDiskMigrations);
  assert.ok(appliedMigrations.includes('20261205030000_a3a_audit_minimum'), '20261205030000_a3a_audit_minimum applied');

  const columns = await pool.query(
    `SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'audit_log_entries'`,
  );
  assert.equal(columns.rowCount, 11);
  const byName = Object.fromEntries(columns.rows.map((r) => [r.column_name, r]));
  for (const name of [
    'id', 'occurred_at', 'actor_type', 'action', 'target_type',
    'before_after_summary_redacted', 'correlation_id',
  ]) {
    assert.equal(byName[name].is_nullable, 'NO', `${name} must be non-null`);
  }
  for (const name of ['actor_id', 'target_id', 'chain_prev_hash', 'chain_hash']) {
    assert.equal(byName[name].is_nullable, 'YES', `${name} must be nullable`);
  }
  assert.equal(byName.occurred_at.data_type, 'timestamp with time zone');

  const indexes = await pool.query(
    `SELECT indexname FROM pg_indexes WHERE tablename = 'audit_log_entries'`,
  );
  assert.ok(indexes.rows.some((r) => r.indexname === 'audit_log_entries_lookup_idx'));
  await pool.end();
});

test('A3A-02 zero initial role-permission grants remain intact', async () => {
  assert.equal(await prisma.role.count(), 4);
  assert.equal(await prisma.permission.count(), 63);
  assert.equal(await prisma.rolePermission.count(), 0);
});

test('A3A-03 upgrade deploy preserves prior migration checksums', async () => {
  await recreateDatabase(UPGRADE_DB);
  const legacyDir = makeMigrationDir(MIGRATIONS_PRE_A4.slice(0, 4));
  const fullDir = makeMigrationDir(MIGRATIONS_PRE_A4);
  try {
    const legacyOut = deploy(join(legacyDir, 'schema.prisma'), urlFor(UPGRADE_DB));
    assert.match(legacyOut, /All migrations have been successfully applied/);
    const pool = new pg.Pool({ connectionString: urlFor(UPGRADE_DB), max: 4 });
    const before = await pool.query(
      'SELECT migration_name, checksum FROM _prisma_migrations ORDER BY migration_name',
    );
    assert.equal(before.rowCount, 4);
    await pool.query(
      `INSERT INTO users (id, full_name, email, account_status)
       VALUES ($1,'Legacy User','a3a-legacy@example.test','PENDING_VERIFICATION')`,
      [randomUUID()],
    );

    const fullOut = deploy(join(fullDir, 'schema.prisma'), urlFor(UPGRADE_DB));
    assert.match(fullOut, /All migrations have been successfully applied/);
    const after = await pool.query(
      'SELECT migration_name, checksum FROM _prisma_migrations ORDER BY migration_name',
    );
    assert.equal(after.rowCount, 5);
    for (const row of before.rows) {
      const current = after.rows.find((r) => r.migration_name === row.migration_name);
      assert.equal(current.checksum, row.checksum, `${row.migration_name} checksum must not change`);
    }
    const users = await pool.query('SELECT count(*)::int AS n FROM users');
    assert.equal(users.rows[0].n, 1, 'legacy rows must survive the additive upgrade');
    const audit = await pool.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'audit_log_entries'`,
    );
    assert.equal(audit.rowCount, 1);
    await pool.end();
  } finally {
    rmSync(legacyDir, { recursive: true, force: true });
    rmSync(fullDir, { recursive: true, force: true });
    await dropDatabase(UPGRADE_DB);
  }
});

test('A3A-04 successful audit append stores all required fields', async () => {
  const beforeCount = await prisma.auditLogEntry.count();
  const correlationId = randomUUID();
  await appendAudit(correlationId, { after: { userId: randomUUID(), roleCode: 'CUSTOMER' } });
  const row = await prisma.auditLogEntry.findFirst({ where: { correlationId } });
  assert.ok(row);
  assert.ok(row.occurredAt instanceof Date);
  assert.equal(row.actorType, 'USER');
  assert.ok(row.actorId);
  assert.equal(row.action, AUDIT_ACTIONS.ROLE_ASSIGNED);
  assert.equal(row.targetType, 'USER');
  assert.ok(row.targetId);
  assert.ok(row.beforeAfterSummaryRedacted.length > 0);
  assert.equal(row.correlationId, correlationId);
  assert.equal(row.chainPrevHash, null);
  assert.equal(row.chainHash, null);
  assert.equal(await prisma.auditLogEntry.count(), beforeCount + 1);
});

test('A3A-05 exact correlation ID persistence', async () => {
  const correlationId = `corr-${randomUUID()}-exact`;
  const appended = await appendAudit(correlationId);
  const row = await prisma.auditLogEntry.findUnique({ where: { id: appended.id } });
  assert.equal(row.correlationId, correlationId);
});

test('A3A-06 UPDATE and DELETE are rejected by the append-only trigger', async () => {
  const appended = await appendAudit(randomUUID());
  await assert.rejects(
    prisma.$executeRaw`UPDATE audit_log_entries SET action = 'CHANGED' WHERE id = ${appended.id}::uuid`,
    /AUDIT_IMMUTABLE/,
  );
  await assert.rejects(
    prisma.$executeRaw`DELETE FROM audit_log_entries WHERE id = ${appended.id}::uuid`,
    /AUDIT_IMMUTABLE/,
  );
  const row = await prisma.auditLogEntry.findUnique({ where: { id: appended.id } });
  assert.equal(row.action, AUDIT_ACTIONS.ROLE_ASSIGNED, 'row must be unchanged');
});

test('A3A-07 redaction prevents secret and token persistence', async () => {
  const correlationId = randomUUID();
  const appended = await appendAudit(correlationId, {
    before: { password: 'hunter2', rawToken: 'raw-token-value', signature: 'sig-value' },
    after: { note: 'secret=do-not-store', reason: 'token=also-hidden', roleCode: 'CUSTOMER' },
  });
  const row = await prisma.auditLogEntry.findUnique({ where: { id: appended.id } });
  for (const secret of ['hunter2', 'raw-token-value', 'sig-value', 'do-not-store', 'also-hidden']) {
    assert.equal(row.beforeAfterSummaryRedacted.includes(secret), false, `${secret} must not be stored`);
  }
  assert.ok(row.beforeAfterSummaryRedacted.includes('CUSTOMER'));
});

test('A3A-08 audit failure after an executed assignment rolls back that assignment', async () => {
  const actor = await createUser('a3a-rollback-actor@example.test');
  const target = await createUser('a3a-rollback-target@example.test');
  await createRole('TEST_A3A_ACTOR', ['user:assign-role', 'role:read']);
  await createRole('TEST_A3A_TARGET', ['role:read']);
  await assignFixture(actor.id, 'TEST_A3A_ACTOR');
  const roleId = (await prisma.role.findUnique({ where: { code: 'TEST_A3A_TARGET' } })).id;
  const before = {
    assignments: await prisma.userRole.count({
      where: { userId: target.id, roleId, revokedAt: null },
    }),
    audits: await prisma.auditLogEntry.count(),
  };
  assert.equal(before.assignments, 0);
  await assert.rejects(
    rbac.assignRole({
      actorUserId: actor.id,
      targetUserId: target.id,
      roleCode: 'TEST_A3A_TARGET',
      correlationId: '',
    }),
  );
  assert.deepEqual(
    {
      assignments: await prisma.userRole.count({
        where: { userId: target.id, roleId, revokedAt: null },
      }),
      audits: await prisma.auditLogEntry.count(),
    },
    before,
    'failed audit insert must roll back the executed assignment and leave no audit row',
  );
  assert.equal(await prisma.auditLogEntry.count({ where: { correlationId: '' } }), 0);
});

test('A3A-09 audit failure after an executed permission replacement rolls back the grants', async () => {
  const actor = await createUser('a3a-super@example.test');
  await createRole('TEST_A3A_SUPER', ['permission:manage', 'role:read']);
  await assignFixture(actor.id, 'TEST_A3A_SUPER');
  await assignFixture(actor.id, 'SUPER_ADMIN');
  await createRole('TEST_A3A_PERMS', ['role:read']);
  const roleId = (await prisma.role.findUnique({ where: { code: 'TEST_A3A_PERMS' } })).id;
  const before = {
    grants: await prisma.rolePermission.count({ where: { roleId } }),
    audits: await prisma.auditLogEntry.count(),
  };
  assert.equal(before.grants, 1);
  await assert.rejects(
    rbac.replaceRolePermissions({
      actorUserId: actor.id,
      roleCode: 'TEST_A3A_PERMS',
      permissionCodes: ['role:read', 'permission:read'],
      correlationId: '',
    }),
  );
  assert.deepEqual(
    {
      grants: await prisma.rolePermission.count({ where: { roleId } }),
      audits: await prisma.auditLogEntry.count(),
    },
    before,
    'failed audit insert must roll back the executed grant replacement',
  );
  assert.equal(await prisma.auditLogEntry.count({ where: { correlationId: '' } }), 0);
});

test('A3A-10 successful assignRole and revokeRole write exactly one audit row each', async () => {
  const actor = await createUser('a3a-ok-actor@example.test');
  const target = await createUser('a3a-ok-target@example.test');
  await createRole('TEST_A3A_OK_ACTOR', ['user:assign-role', 'role:read']);
  await createRole('TEST_A3A_OK_TARGET', ['role:read']);
  await assignFixture(actor.id, 'TEST_A3A_OK_ACTOR');
  const beforeCount = await prisma.auditLogEntry.count();

  const assigned = await rbac.assignRole({
    actorUserId: actor.id,
    targetUserId: target.id,
    roleCode: 'TEST_A3A_OK_TARGET',
    correlationId: randomUUID(),
  });
  const revoked = await rbac.revokeRole({
    actorUserId: actor.id,
    targetUserId: target.id,
    roleCode: 'TEST_A3A_OK_TARGET',
    correlationId: randomUUID(),
  });

  assert.equal(await prisma.auditLogEntry.count(), beforeCount + 2);
  const rows = await prisma.auditLogEntry.findMany({
    where: { id: { in: [assigned.auditId, revoked.auditId] } },
  });
  assert.deepEqual(rows.map((r) => r.action).sort(), [
    AUDIT_ACTIONS.ROLE_ASSIGNED,
    AUDIT_ACTIONS.ROLE_REVOKED,
  ]);
  const assignment = await prisma.userRole.findUnique({
    where: { userId_roleId: { userId: target.id, roleId: (await prisma.role.findUnique({ where: { code: 'TEST_A3A_OK_TARGET' } })).id } },
  });
  assert.ok(assignment.revokedAt, 'revocation must be persisted');
});

test('A3A-11 restricted delegation and last-admin checks remain intact', async () => {
  const actor = await createUser('a3a-policy-actor@example.test');
  await createRole('TEST_A3A_POLICY_ACTOR', ['user:assign-role', 'role:manage', 'role:read']);
  await createRole('TEST_A3A_POLICY_WIDE', ['role:manage', 'role:read', 'permission:read']);
  await createRole('TEST_A3A_ADMIN', ['role:manage']);
  await assignFixture(actor.id, 'TEST_A3A_POLICY_ACTOR');
  await assert.rejects(
    rbac.assertCanAssignRole(actor.id, 'TEST_A3A_POLICY_WIDE'),
    /DELEGATION_DENIED/,
  );

  const admin1 = await createUser('a3a-admin1@example.test');
  const admin2 = await createUser('a3a-admin2@example.test');
  await assignFixture(admin1.id, 'TEST_A3A_ADMIN');
  await assignFixture(admin2.id, 'TEST_A3A_ADMIN');
  const otherAdmin = await prisma.user.findUnique({
    where: { email: 'a3a-super@example.test' },
  });
  await assert.rejects(
    rbac.assertLastAdminAllows({
      revokeRoles: [
        { userId: admin1.id, roleCode: 'TEST_A3A_ADMIN' },
        { userId: admin2.id, roleCode: 'TEST_A3A_ADMIN' },
        { userId: actor.id, roleCode: 'TEST_A3A_POLICY_ACTOR' },
        { userId: otherAdmin.id, roleCode: 'TEST_A3A_SUPER' },
      ],
    }),
    /LAST_ADMIN_REQUIRED/,
  );
  // With other admins still eligible, the implemented revoke is allowed and
  // writes its audit row; the last-admin denial itself is asserted above.
  const beforeAudits = await prisma.auditLogEntry.count();
  await rbac.revokeRole({
    actorUserId: actor.id,
    targetUserId: admin1.id,
    roleCode: 'TEST_A3A_ADMIN',
    correlationId: randomUUID(),
  });
  assert.equal(await prisma.auditLogEntry.count(), beforeAudits + 1);
});

test('A3A-12 account lifecycle mutations remain fail-closed', async () => {
  const beforeCount = await prisma.auditLogEntry.count();
  await assert.rejects(rbac.deactivateUser({}), /CRITICAL_AUDIT_REQUIRED/);
  await assert.rejects(rbac.reactivateUser({}), /CRITICAL_AUDIT_REQUIRED/);
  assert.equal(await prisma.auditLogEntry.count(), beforeCount);
});

test('A3A-13 successful replaceRolePermissions writes exactly one audit row', async () => {
  const actor = await prisma.user.findUnique({ where: { email: 'a3a-super@example.test' } });
  await createRole('TEST_A3A_REPLACE_OK', ['role:read']);
  const roleId = (await prisma.role.findUnique({ where: { code: 'TEST_A3A_REPLACE_OK' } })).id;
  const beforeAudits = await prisma.auditLogEntry.count();

  const result = await rbac.replaceRolePermissions({
    actorUserId: actor.id,
    roleCode: 'TEST_A3A_REPLACE_OK',
    permissionCodes: ['role:read', 'permission:read'],
    correlationId: randomUUID(),
  });
  assert.ok(result.auditId);
  assert.deepEqual((await rbac.rolePermissionCodes('TEST_A3A_REPLACE_OK')).sort(), [
    'permission:read',
    'role:read',
  ]);
  assert.equal(await prisma.auditLogEntry.count(), beforeAudits + 1);
  const row = await prisma.auditLogEntry.findUnique({ where: { id: result.auditId } });
  assert.equal(row.action, AUDIT_ACTIONS.ROLE_PERMISSIONS_REPLACED);
  assert.equal(row.targetId, roleId);
});

test('A3A-14 combined last-admin permission removal is denied as one projected state', async () => {
  const { client, service } = await freshService(ISOLATED_DBS[0]);
  try {
    const admin1 = await createUser('a3a-both-admin1@example.test', client);
    const admin2 = await createUser('a3a-both-admin2@example.test', client);
    await createRole('TEST_BOTH_ADMIN', ['role:manage', 'permission:manage'], client);
    await assignFixture(admin1.id, 'TEST_BOTH_ADMIN', client);
    await assignFixture(admin2.id, 'TEST_BOTH_ADMIN', client);
    await assignFixture(admin1.id, 'SUPER_ADMIN', client);
    const beforeAudits = await client.auditLogEntry.count();

    await assert.rejects(
      service.replaceRolePermissions({
        actorUserId: admin1.id,
        roleCode: 'TEST_BOTH_ADMIN',
        permissionCodes: ['role:read'],
        correlationId: randomUUID(),
      }),
      /LAST_ADMIN_REQUIRED/,
    );
    assert.deepEqual((await service.rolePermissionCodes('TEST_BOTH_ADMIN', client)).sort(), [
      'permission:manage',
      'role:manage',
    ]);
    assert.equal(await client.auditLogEntry.count(), beforeAudits);

    // A change that keeps one administrative permission still works.
    const ok = await service.replaceRolePermissions({
      actorUserId: admin1.id,
      roleCode: 'TEST_BOTH_ADMIN',
      permissionCodes: ['role:manage', 'role:read'],
      correlationId: randomUUID(),
    });
    assert.ok(ok.auditId);
    assert.deepEqual((await service.rolePermissionCodes('TEST_BOTH_ADMIN', client)).sort(), [
      'role:manage',
      'role:read',
    ]);
    assert.equal(await client.auditLogEntry.count(), beforeAudits + 1);
  } finally {
    await client.$disconnect();
  }
});

test('A3A-15 concurrent revocations cannot leave the system without an administrator', async () => {
  const { client, service } = await freshService(ISOLATED_DBS[1]);
  try {
    await createRole('TEST_CONC_ACTOR', ['user:assign-role', 'role:read'], client);
    await createRole('TEST_CONC_ADMIN', ['role:manage'], client);
    const adminA = await createUser('a3a-conc-a@example.test', client);
    const adminB = await createUser('a3a-conc-b@example.test', client);
    await assignFixture(adminA.id, 'TEST_CONC_ACTOR', client);
    await assignFixture(adminB.id, 'TEST_CONC_ACTOR', client);
    await assignFixture(adminA.id, 'TEST_CONC_ADMIN', client);
    await assignFixture(adminB.id, 'TEST_CONC_ADMIN', client);

    const results = await Promise.allSettled([
      service.revokeRole({
        actorUserId: adminA.id,
        targetUserId: adminB.id,
        roleCode: 'TEST_CONC_ADMIN',
        correlationId: randomUUID(),
      }),
      service.revokeRole({
        actorUserId: adminB.id,
        targetUserId: adminA.id,
        roleCode: 'TEST_CONC_ADMIN',
        correlationId: randomUUID(),
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.match(rejected[0].reason.message, /LAST_ADMIN_REQUIRED/);
    const adminRoleId = (await client.role.findUnique({ where: { code: 'TEST_CONC_ADMIN' } })).id;
    assert.equal(
      await client.userRole.count({ where: { roleId: adminRoleId, revokedAt: null } }),
      1,
      'exactly one administrator must remain',
    );
    assert.equal(await client.auditLogEntry.count(), 1, 'only the successful revoke is audited');
  } finally {
    await client.$disconnect();
  }
});

test('A3A-16 revokeRole rejects a missing target user without an audit event', async () => {
  const actor = await prisma.user.findUnique({ where: { email: 'a3a-ok-actor@example.test' } });
  const beforeAudits = await prisma.auditLogEntry.count();
  await assert.rejects(
    rbac.revokeRole({
      actorUserId: actor.id,
      targetUserId: randomUUID(),
      roleCode: 'TEST_A3A_OK_TARGET',
      correlationId: randomUUID(),
    }),
    /TARGET_USER_NOT_FOUND/,
  );
  assert.equal(await prisma.auditLogEntry.count(), beforeAudits);
});

test('A3A-17 revokeRole rejects a missing role assignment without an audit event', async () => {
  const actor = await prisma.user.findUnique({ where: { email: 'a3a-ok-actor@example.test' } });
  const neverAssigned = await createUser('a3a-never-assigned@example.test');
  await createRole('TEST_A3A_NEVER', ['role:read']);
  const beforeAudits = await prisma.auditLogEntry.count();
  await assert.rejects(
    rbac.revokeRole({
      actorUserId: actor.id,
      targetUserId: neverAssigned.id,
      roleCode: 'TEST_A3A_NEVER',
      correlationId: randomUUID(),
    }),
    /ROLE_ASSIGNMENT_NOT_FOUND/,
  );
  assert.equal(await prisma.auditLogEntry.count(), beforeAudits);
});

test('A3A-18 revokeRole rejects an already-revoked assignment without an audit event', async () => {
  const actor = await prisma.user.findUnique({ where: { email: 'a3a-ok-actor@example.test' } });
  const target = await prisma.user.findUnique({ where: { email: 'a3a-ok-target@example.test' } });
  const beforeAudits = await prisma.auditLogEntry.count();
  await assert.rejects(
    rbac.revokeRole({
      actorUserId: actor.id,
      targetUserId: target.id,
      roleCode: 'TEST_A3A_OK_TARGET',
      correlationId: randomUUID(),
    }),
    /ROLE_ASSIGNMENT_NOT_FOUND/,
  );
  assert.equal(await prisma.auditLogEntry.count(), beforeAudits);
});

test('A3A-19 audit failure after an executed revocation rolls back that revocation', async () => {
  const actor = await prisma.user.findUnique({ where: { email: 'a3a-ok-actor@example.test' } });
  const target = await createUser('a3a-revoke-rollback@example.test');
  await createRole('TEST_A3A_RB_TARGET', ['role:read']);
  await rbac.assignRole({
    actorUserId: actor.id,
    targetUserId: target.id,
    roleCode: 'TEST_A3A_RB_TARGET',
    correlationId: randomUUID(),
  });
  const roleId = (await prisma.role.findUnique({ where: { code: 'TEST_A3A_RB_TARGET' } })).id;
  const before = {
    active: await prisma.userRole.count({
      where: { userId: target.id, roleId, revokedAt: null },
    }),
    audits: await prisma.auditLogEntry.count(),
  };
  assert.equal(before.active, 1);
  await assert.rejects(
    rbac.revokeRole({
      actorUserId: actor.id,
      targetUserId: target.id,
      roleCode: 'TEST_A3A_RB_TARGET',
      correlationId: '',
    }),
  );
  assert.deepEqual(
    {
      active: await prisma.userRole.count({
        where: { userId: target.id, roleId, revokedAt: null },
      }),
      audits: await prisma.auditLogEntry.count(),
    },
    before,
    'failed audit insert must roll back the executed revocation',
  );
  assert.equal(await prisma.auditLogEntry.count({ where: { correlationId: '' } }), 0);
});

test('A3A-20 strict metadata redaction keeps only typed safe values', async () => {
  const summary = redactSummary({
    before: {
      note: 'password=free-text-secret',
      reason: 'token=free-text-token',
      roleCode: 'CUSTOMER',
      permissionCodes: ['role:read', 'permission:read'],
      roleIds: ['a', 'b'],
      accountStatus: 'PENDING_VERIFICATION',
    },
    after: {
      roleCode: { password: 'nested-secret', roleCode: 'MANAGER' },
      permissionCode: ['role:manage', 'permission:manage'],
      permissionCodes: ['role:manage', { secret: 'array-object-secret' }],
      status: 'token=status-secret',
      unknownField: 'password=unknown-secret',
    },
  });
  assert.equal(summary.includes('free-text-secret'), false);
  assert.equal(summary.includes('free-text-token'), false);
  assert.equal(summary.includes('nested-secret'), false);
  assert.equal(summary.includes('array-object-secret'), false);
  assert.equal(summary.includes('unknown-secret'), false);
  assert.equal(summary.includes('status-secret'), false);

  const parsed = JSON.parse(summary);
  assert.equal('note' in parsed.before, false);
  assert.equal('reason' in parsed.before, false);
  assert.equal(parsed.before.roleCode, 'CUSTOMER');
  assert.deepEqual(parsed.before.permissionCodes, ['role:read', 'permission:read']);
  assert.deepEqual(parsed.before.roleIds, ['a', 'b']);
  assert.equal(parsed.before.accountStatus, 'PENDING_VERIFICATION');
  assert.equal('roleCode' in parsed.after, false, 'nested object must be discarded');
  assert.equal('permissionCode' in parsed.after, false, 'array under a string key must be discarded');
  assert.equal('permissionCodes' in parsed.after, false, 'array with a non-string element must be discarded');
  assert.equal(parsed.after.status, '[REDACTED]');
  assert.equal('unknownField' in parsed.after, false);

  const correlationId = randomUUID();
  const appended = await appendAudit(correlationId, {
    after: {
      roleCode: 'CUSTOMER',
      permissionCodes: ['role:read'],
      note: 'secret=do-not-store',
    },
  });
  const row = await prisma.auditLogEntry.findUnique({ where: { id: appended.id } });
  assert.equal(row.beforeAfterSummaryRedacted.includes('do-not-store'), false);
  assert.equal(row.beforeAfterSummaryRedacted.includes('CUSTOMER'), true);
  assert.equal(row.beforeAfterSummaryRedacted.includes('role:read'), true);
});
