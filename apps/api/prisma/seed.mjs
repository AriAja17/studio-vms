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
// Prefer built output; fall back to TypeScript source (Node native type stripping)
// so `node apps/api/prisma/seed.mjs` works before `npm run build`.
function requireAny(candidates) {
  let lastError;
  for (const candidate of candidates) {
    try { return require(candidate); } catch (error) { lastError = error; }
  }
  throw lastError;
}

const { PasswordService } = requireAny(['../dist/auth/password.service.js', '../src/auth/password.service.ts']);
const {
  PERMISSION_CATALOG,
  isCriticalPermissionCode,
} = requireAny(['../dist/rbac/permission-catalog.js', '../src/rbac/permission-catalog.ts']);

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

// --- demo bookings (A10, MVP H7) --------------------------------------------
// Four demo bookings for the demo customer (customer@demo.vms.local), fixed
// UUIDs, idempotent. Relative local days in APP_TIMEZONE (default Asia/Jakarta).
// No PENDING_PAYMENT order is created for the demo customer (one-pending rule).

const DEMO_CUSTOMER_ID = 'a5a00004-0000-4000-8000-000000000004';
const CURRENCY_IDR = 'IDR';
const CHANNEL_ONLINE = 'ONLINE';
const DP_FIXED_AMOUNT = 50000n;
const SIMULATED_PROVIDER = 'SIMULATED';

function seedTimeZone() {
  const raw = process.env.APP_TIMEZONE;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : 'Asia/Jakarta';
}

function localPartsInTz(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  let hour = get('hour');
  hour %= 24;
  return { year: get('year'), month: get('month'), day: get('day'), hour, minute: get('minute') };
}

// UTC instant whose local wall-clock in `timeZone` equals the given parts.
function zonedLocalToUtc(parts, timeZone) {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0);
  let ts = target;
  for (let i = 0; i < 4; i += 1) {
    const local = localPartsInTz(new Date(ts), timeZone);
    const localAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, 0);
    const diff = target - localAsUtc;
    if (diff === 0) break;
    ts += diff;
  }
  return new Date(ts);
}

function shiftLocalDay(parts, delta) {
  const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + delta, 0, 0, 0));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function localAt(dayParts, hour, minute, timeZone) {
  return zonedLocalToUtc({ ...dayParts, hour, minute }, timeZone);
}

// Upsert order + child booking + price snapshot + studio line + reservations +
// payment attempt for one demo booking. Fixed ids; reservations recreated.
async function upsertDemoBooking(prisma, booking) {
  const {
    orderId, childBookingId, snapshotId, snapshotLineId, paymentId, reservationId,
    studioId, studioName, hourlyRate, durationHours, startsAt, status, reservationStatus,
    paid, cancelledAt, cancelNote,
  } = booking;

  const endsAt = new Date(startsAt.getTime() + durationHours * 3_600_000);
  const totalAmount = hourlyRate * BigInt(durationHours);
  const dpAmount = DP_FIXED_AMOUNT < totalAmount ? DP_FIXED_AMOUNT : totalAmount;
  const submittedAt = new Date(startsAt.getTime() - 2 * 3_600_000);
  const dpDeadlineAt = new Date(submittedAt.getTime() + 30 * 60_000);
  const orderData = {
    customerId: DEMO_CUSTOMER_ID,
    channel: CHANNEL_ONLINE,
    status,
    submittedAt,
    dpDeadlineAt,
    currency: CURRENCY_IDR,
  };

  await prisma.order.upsert({ where: { id: orderId }, update: orderData, create: { id: orderId, ...orderData } });

  const childData = {
    orderId,
    studioId,
    startsAt,
    endsAt,
    durationHours,
    status,
    confirmedAt: paid ? submittedAt : null,
    cancelledAt: cancelledAt ?? null,
    cancelNote: cancelNote ?? null,
  };
  await prisma.childBooking.upsert({ where: { id: childBookingId }, update: childData, create: { id: childBookingId, ...childData } });

  const snapshotData = {
    childBookingId,
    snapshotNo: 1,
    studioSubtotal: totalAmount,
    equipmentSubtotal: 0n,
    taxAmount: 0n,
    serviceFeeAmount: 0n,
    gatewayFeeAmount: 0n,
    totalAmount,
    currency: CURRENCY_IDR,
  };
  await prisma.priceSnapshot.upsert({ where: { id: snapshotId }, update: snapshotData, create: { id: snapshotId, ...snapshotData } });

  const lineData = {
    snapshotId,
    lineType: 'STUDIO',
    sourceId: studioId,
    description: studioName,
    quantity: durationHours,
    unitPrice: hourlyRate,
    lineAmount: totalAmount,
  };
  await prisma.priceSnapshotLine.upsert({ where: { id: snapshotLineId }, update: lineData, create: { id: snapshotLineId, ...lineData } });
  await prisma.childBooking.update({ where: { id: childBookingId }, data: { activePriceSnapshotId: snapshotId } });

  // Reservations: idempotent replace (deleteMany by order_id then create).
  await prisma.resourceReservation.deleteMany({ where: { orderId } });
  await prisma.resourceReservation.create({
    data: {
      id: reservationId,
      resourceType: 'STUDIO',
      studioId,
      customerId: DEMO_CUSTOMER_ID,
      orderId,
      childBookingId,
      status: reservationStatus,
      startsAt,
      endsAt,
      quantity: null,
    },
  });

  // Payment attempt status follows the `paid` flag (SUCCEEDED vs INITIATED).
  const providerRef = `sim_${paymentId}`;
  const paymentData = {
    orderId,
    provider: SIMULATED_PROVIDER,
    providerRef,
    amount: dpAmount,
    status: paid ? 'SUCCEEDED' : 'INITIATED',
    checkoutUrl: `https://sim.payments.local/checkout/${providerRef}`,
    paidAt: paid ? submittedAt : null,
    expiresAt: dpDeadlineAt,
  };
  await prisma.paymentAttempt.upsert({ where: { id: paymentId }, update: paymentData, create: { id: paymentId, ...paymentData } });
}

async function seedDemoBookings(prisma) {
  const timeZone = seedTimeZone();
  const todayLocal = localPartsInTz(new Date(), timeZone);
  const tomorrow = shiftLocalDay(todayLocal, 1);
  const yesterday = shiftLocalDay(todayLocal, -1);

  const bookings = [
    {
      // CONFIRMED: tomorrow 10:00 local, Studio Melodi, 2h
      orderId: 'a5a00005-0000-4000-8000-000000000001',
      childBookingId: 'a5a00006-0000-4000-8000-000000000001',
      snapshotId: 'a5a00007-0000-4000-8000-000000000001',
      snapshotLineId: 'a5a00008-0000-4000-8000-000000000001',
      paymentId: 'a5a00009-0000-4000-8000-000000000001',
      reservationId: 'a5a0000a-0000-4000-8000-000000000001',
      studioId: STUDIO_MELODI_ID, studioName: 'Studio Melodi', hourlyRate: 150000n,
      durationHours: 2, startsAt: localAt(tomorrow, 10, 0, timeZone),
      status: 'CONFIRMED', reservationStatus: 'CONFIRMED', paid: true,
    },
    {
      // CHECKED_IN: today 09:00 local, Studio Harmoni, 1h
      orderId: 'a5a00005-0000-4000-8000-000000000002',
      childBookingId: 'a5a00006-0000-4000-8000-000000000002',
      snapshotId: 'a5a00007-0000-4000-8000-000000000002',
      snapshotLineId: 'a5a00008-0000-4000-8000-000000000002',
      paymentId: 'a5a00009-0000-4000-8000-000000000002',
      reservationId: 'a5a0000a-0000-4000-8000-000000000002',
      studioId: STUDIO_HARMONI_ID, studioName: 'Studio Harmoni', hourlyRate: 200000n,
      durationHours: 1, startsAt: localAt(todayLocal, 9, 0, timeZone),
      status: 'CHECKED_IN', reservationStatus: 'CONFIRMED', paid: true,
    },
    {
      // COMPLETED: yesterday 14:00 local, Studio Melodi, 2h
      orderId: 'a5a00005-0000-4000-8000-000000000003',
      childBookingId: 'a5a00006-0000-4000-8000-000000000003',
      snapshotId: 'a5a00007-0000-4000-8000-000000000003',
      snapshotLineId: 'a5a00008-0000-4000-8000-000000000003',
      paymentId: 'a5a00009-0000-4000-8000-000000000003',
      reservationId: 'a5a0000a-0000-4000-8000-000000000003',
      studioId: STUDIO_MELODI_ID, studioName: 'Studio Melodi', hourlyRate: 150000n,
      durationHours: 2, startsAt: localAt(yesterday, 14, 0, timeZone),
      status: 'COMPLETED', reservationStatus: 'CONFIRMED', paid: true,
    },
    {
      // CANCELLED: tomorrow 13:00 local, Studio Ritme, 1h, note `DP hangus`
      orderId: 'a5a00005-0000-4000-8000-000000000004',
      childBookingId: 'a5a00006-0000-4000-8000-000000000004',
      snapshotId: 'a5a00007-0000-4000-8000-000000000004',
      snapshotLineId: 'a5a00008-0000-4000-8000-000000000004',
      paymentId: 'a5a00009-0000-4000-8000-000000000004',
      reservationId: 'a5a0000a-0000-4000-8000-000000000004',
      studioId: STUDIO_RITME_ID, studioName: 'Studio Ritme', hourlyRate: 120000n,
      durationHours: 1, startsAt: localAt(tomorrow, 13, 0, timeZone),
      status: 'CANCELLED', reservationStatus: 'CANCELLED', paid: true,
      // Deterministic cancellation timestamp (no wall-clock); before submittedAt.
      cancelledAt: new Date(localAt(tomorrow, 13, 0, timeZone).getTime() - 3 * 3_600_000), cancelNote: 'DP hangus',
    },
  ];

  for (const booking of bookings) {
    await upsertDemoBooking(prisma, booking);
  }
  return bookings.length;
}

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

    // A10 (MVP H7): demo bookings for the demo customer (idempotent; fixed UUIDs).
    await seedDemoBookings(prisma);
    const bookings = await prisma.order.count({ where: { customerId: DEMO_CUSTOMER_ID } });

    const grants = await prisma.rolePermission.count();
    console.log(
      `SEED OK studios=${STUDIOS.length} equipment=${EQUIPMENT.length} users=${DEMO_USERS.length} grants=${grants} bookings=${bookings}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('SEED FAILED', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
