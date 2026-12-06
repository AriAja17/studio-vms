// A5 (MVP H2) demo seed. Idempotent: upsert everywhere, fixed UUIDs.
// Run after build: node apps/api/prisma/seed.mjs
// DATABASE_URL from environment or .env (root or apps/api); no dotenv dependency.
// WF-21 (Owner ACC 6 Des 2026): DEMO_ROLE_GRANTS upserts role_permissions for the
// demo roles only (demo data; NOT a production role policy; no critical permission;
// seed writes role_permissions directly without A3a audit, accepted for demo data
// only). RbacService.ensureSeed() keeps creating ZERO grants. No passwords are
// ever logged.
//
// Demo users (all password: Demo1234!)  <- comment only; never printed.
//   superadmin@demo.vms.local -> SUPER_ADMIN
//   manager@demo.vms.local    -> MANAGER
//   staff@demo.vms.local      -> STAFF
//   customer@demo.vms.local   -> CUSTOMER
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));

// Load .env files without overriding already-set environment variables.
// Real environment always wins; first file loaded wins between files.
for (const candidate of [
  resolve(HERE, '../.env'), // apps/api/.env
  resolve(HERE, '../../.env'), // repo root .env
  resolve(process.cwd(), '.env'),
]) {
  try {
    process.loadEnvFile(candidate);
  } catch {
    /* file missing or unreadable: ignore */
  }
}

const { PrismaClient } = require('@prisma/client');
const { PasswordService } = require('../dist/auth/password.service.js');
const {
  PERMISSION_CATALOG,
  isCriticalPermissionCode,
} = require('../dist/rbac/permission-catalog.js');

const DEMO_PASSWORD = 'Demo1234!'; // applied to demo users; never printed

const BUILTIN_ROLES = ['SUPER_ADMIN', 'MANAGER', 'STAFF', 'CUSTOMER'];

const ROLE_IDS = {
  SUPER_ADMIN: 'a5a00003-0000-4000-8000-000000000001',
  MANAGER: 'a5a00003-0000-4000-8000-000000000002',
  STAFF: 'a5a00003-0000-4000-8000-000000000003',
  CUSTOMER: 'a5a00003-0000-4000-8000-000000000004',
};

const STUDIO_MELODI_ID = 'a5a00001-0000-4000-8000-000000000001';
const STUDIO_HARMONI_ID = 'a5a00001-0000-4000-8000-000000000002';
const STUDIO_RITME_ID = 'a5a00001-0000-4000-8000-000000000003';

// dayOfWeek: 0 = Sunday .. 6 = Saturday.
const STUDIOS = [
  {
    id: STUDIO_MELODI_ID,
    name: 'Studio Melodi',
    hourlyRate: 150000n,
    facilities: 'AC, Sound System, Keyboard',
    // Mon-Fri 09:00-21:00; Sat-Sun 10:00-18:00
    hours: [
      { dayOfWeek: 0, opensAt: '10:00', closesAt: '18:00' },
      { dayOfWeek: 1, opensAt: '09:00', closesAt: '21:00' },
      { dayOfWeek: 2, opensAt: '09:00', closesAt: '21:00' },
      { dayOfWeek: 3, opensAt: '09:00', closesAt: '21:00' },
      { dayOfWeek: 4, opensAt: '09:00', closesAt: '21:00' },
      { dayOfWeek: 5, opensAt: '09:00', closesAt: '21:00' },
      { dayOfWeek: 6, opensAt: '10:00', closesAt: '18:00' },
    ],
  },
  {
    id: STUDIO_HARMONI_ID,
    name: 'Studio Harmoni',
    hourlyRate: 200000n,
    facilities: 'AC, Drum, Mixer',
    // daily 08:00-22:00
    hours: Array.from({ length: 7 }, (_, day) => ({ dayOfWeek: day, opensAt: '08:00', closesAt: '22:00' })),
  },
  {
    id: STUDIO_RITME_ID,
    name: 'Studio Ritme',
    hourlyRate: 120000n,
    facilities: 'AC, Guitar Amp',
    // Mon-Sat 10:00-20:00
    hours: Array.from({ length: 6 }, (_, i) => ({ dayOfWeek: i + 1, opensAt: '10:00', closesAt: '20:00' })),
  },
];

const EQUIPMENT = [
  { id: 'a5a00002-0000-4000-8000-000000000001', name: 'Microphone Shure SM58', totalQuantity: 4, rate: 25000n },
  { id: 'a5a00002-0000-4000-8000-000000000002', name: 'Guitar Amplifier', totalQuantity: 2, rate: 40000n },
  { id: 'a5a00002-0000-4000-8000-000000000003', name: 'Bass Amplifier', totalQuantity: 2, rate: 45000n },
  { id: 'a5a00002-0000-4000-8000-000000000004', name: 'Keyboard Yamaha', totalQuantity: 1, rate: 60000n },
  { id: 'a5a00002-0000-4000-8000-000000000005', name: 'Drum Set', totalQuantity: 1, rate: 75000n },
];

const DEMO_USERS = [
  { id: 'a5a00004-0000-4000-8000-000000000001', email: 'superadmin@demo.vms.local', fullName: 'Super Admin', role: 'SUPER_ADMIN' },
  { id: 'a5a00004-0000-4000-8000-000000000002', email: 'manager@demo.vms.local', fullName: 'Manager', role: 'MANAGER' },
  { id: 'a5a00004-0000-4000-8000-000000000003', email: 'staff@demo.vms.local', fullName: 'Staff', role: 'STAFF' },
  { id: 'a5a00004-0000-4000-8000-000000000004', email: 'customer@demo.vms.local', fullName: 'Customer', role: 'CUSTOMER' },
];

// WF-21 (Owner ACC 6 Des 2026): demo role grants for the seed only.
// Role code -> permission codes. Permission codes must exist in
// PERMISSION_CATALOG; unknown codes throw. NO critical permission
// (role:manage, permission:manage, user:assign-role, user:deactivate,
// user:reactivate, role:rollback) may be granted to any demo role.
// RbacService.ensureSeed() keeps creating ZERO grants.
const DEMO_ROLE_GRANTS = {
  SUPER_ADMIN: [
    'role:read',
    'permission:read',
    'studio:read',
    'studio:create',
    'studio:update',
    'equipment:read',
    'equipment:manage',
    'audit:read',
  ],
  MANAGER: [
    'studio:read',
    'studio:create',
    'studio:update',
    'studio:hours:manage',
    'studio:facility:manage',
    'equipment:read',
    'equipment:manage',
    'booking:read-operational',
    'booking:create:assisted',
    'customer:lookup',
    'reports:read:operational',
    'role:read',
  ],
  STAFF: [
    'studio:read',
    'equipment:read',
    'booking:read-operational',
    'booking:create:assisted',
    'customer:lookup',
    'operations:checkin:validate',
    'operations:equipment-handover',
    'operations:damage:record',
  ],
  CUSTOMER: [
    'account:read-own',
    'booking:read-own',
    'booking:cancel:own',
    'order:create',
    'order:read-own',
    'payment:read-own',
    'notification:read',
    'availability:check',
    'public:studio:read',
    'equipment:read-public',
  ],
};

// Postgres `time` without tz: local wall-clock on a fixed epoch date.
function timeDate(hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));
}

// Fail loudly on any grant that is not in the approved permission catalogue
// or that names a critical permission (WF-21: no critical permission on any
// demo role). Runs before any write.
function assertDemoRoleGrantsValid() {
  const catalogCodes = new Set(PERMISSION_CATALOG.map((p) => p.code));
  for (const [roleCode, permissionCodes] of Object.entries(DEMO_ROLE_GRANTS)) {
    if (!BUILTIN_ROLES.includes(roleCode)) {
      throw new Error(`DEMO_ROLE_GRANTS: unknown role code: ${roleCode}`);
    }
    for (const permissionCode of permissionCodes) {
      if (!catalogCodes.has(permissionCode)) {
        throw new Error(
          `DEMO_ROLE_GRANTS: permission code not in catalogue: ${permissionCode} (role ${roleCode})`,
        );
      }
      if (isCriticalPermissionCode(permissionCode)) {
        throw new Error(
          `DEMO_ROLE_GRANTS: critical permission not allowed for demo role: ${permissionCode} (role ${roleCode})`,
        );
      }
    }
  }
}

async function main() {
  const prisma = new PrismaClient();
  const passwords = new PasswordService();
  try {
    assertDemoRoleGrantsValid();

    // Roles: upsert by code.
    for (const code of BUILTIN_ROLES) {
      await prisma.role.upsert({
        where: { code },
        update: { name: code, isBuiltin: true },
        create: { id: ROLE_IDS[code], code, name: code, isBuiltin: true },
      });
    }

    // Permissions: upsert full approved catalogue (same fields as
    // RbacService.ensureSeed(); ensureSeed itself keeps creating zero grants).
    for (const seed of PERMISSION_CATALOG) {
      const split = seed.code.lastIndexOf(':');
      const resource = split >= 0 ? seed.code.slice(0, split) : seed.code;
      const action = split >= 0 ? seed.code.slice(split + 1) : '';
      await prisma.permission.upsert({
        where: { code: seed.code },
        update: { isCritical: seed.criticality === 'Critical', resource, action },
        create: {
          code: seed.code,
          description: seed.canonicalCriticalName ?? null,
          isCritical: seed.criticality === 'Critical',
          resource,
          action,
        },
      });
    }

    // WF-21: role_permissions grants for demo roles; idempotent upsert on
    // composite id roleId_permissionId. No audit append (demo data only).
    for (const [roleCode, permissionCodes] of Object.entries(DEMO_ROLE_GRANTS)) {
      const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true } });
      if (!role) throw new Error(`Role not seeded: ${roleCode}`);
      for (const permissionCode of permissionCodes) {
        const permission = await prisma.permission.findUnique({
          where: { code: permissionCode },
          select: { id: true },
        });
        if (!permission) throw new Error(`Permission not seeded: ${permissionCode}`);
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          update: {},
          create: { roleId: role.id, permissionId: permission.id },
        });
      }
    }

    // Studios: upsert by id; hours deleteMany + createMany (idempotent replace).
    for (const studio of STUDIOS) {
      await prisma.studio.upsert({
        where: { id: studio.id },
        update: {
          name: studio.name,
          hourlyRate: studio.hourlyRate,
          status: 'ACTIVE',
          facilities: studio.facilities,
          startGranularityMinutes: 15,
        },
        create: {
          id: studio.id,
          name: studio.name,
          hourlyRate: studio.hourlyRate,
          status: 'ACTIVE',
          facilities: studio.facilities,
          startGranularityMinutes: 15,
        },
      });
      await prisma.studioOperatingHour.deleteMany({ where: { studioId: studio.id } });
      await prisma.studioOperatingHour.createMany({
        data: studio.hours.map((hour) => ({
          studioId: studio.id,
          dayOfWeek: hour.dayOfWeek,
          opensAt: timeDate(hour.opensAt),
          closesAt: timeDate(hour.closesAt),
        })),
      });
    }

    // Equipment: upsert by id.
    for (const equipment of EQUIPMENT) {
      await prisma.equipment.upsert({
        where: { id: equipment.id },
        update: {
          name: equipment.name,
          totalQuantity: equipment.totalQuantity,
          rate: equipment.rate,
          status: 'ACTIVE',
        },
        create: {
          id: equipment.id,
          name: equipment.name,
          totalQuantity: equipment.totalQuantity,
          rate: equipment.rate,
          status: 'ACTIVE',
        },
      });
    }

    // Demo users: upsert by email; assign roles via user_roles upsert.
    const passwordHash = await passwords.hash(DEMO_PASSWORD);
    const now = new Date();
    for (const user of DEMO_USERS) {
      const row = await prisma.user.upsert({
        where: { email: user.email },
        update: {
          fullName: user.fullName,
          passwordHash,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: now,
          phone: null,
        },
        create: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          passwordHash,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: now,
          phone: null,
        },
      });
      const role = await prisma.role.findUnique({ where: { code: user.role }, select: { id: true } });
      if (!role) throw new Error(`Role not seeded: ${user.role}`);
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: row.id, roleId: role.id } },
        update: {},
        create: { userId: row.id, roleId: role.id },
      });
    }

    const grants = await prisma.rolePermission.count();
    console.log(
      `SEED OK studios=${STUDIOS.length} equipment=${EQUIPMENT.length} users=${DEMO_USERS.length} grants=${grants}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('SEED FAILED', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
