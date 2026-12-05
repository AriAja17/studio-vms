// A3 RBAC basic + A3a audited critical mutations — service layer only.
// No controller, HTTP route, session, authentication guard, persistent cache,
// hash-chain or new migration here. Built on the A1 RBAC tables and the A2a
// account services. Audited mutations run their write and audit append in one
// Prisma transaction; account lifecycle operations stay fail-closed.
import { Prisma, PrismaClient } from '@prisma/client';
import { AUDIT_ACTIONS, AuditService } from '../audit/audit.service';
import {
  BUILTIN_ROLE_CODES,
  PERMISSION_CATALOG,
  isCriticalPermissionCode,
} from './permission-catalog';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface CriticalMutationInput {
  actorUserId: string;
  correlationId: string;
}

export interface AssignRoleInput extends CriticalMutationInput {
  targetUserId: string;
  roleCode: string;
}

export interface RevokeRoleInput extends CriticalMutationInput {
  targetUserId: string;
  roleCode: string;
}

export interface ReplaceRolePermissionsInput extends CriticalMutationInput {
  roleCode: string;
  permissionCodes: string[];
}

// Empty, malformed or unauthenticated calls stay denied with the stable A3
// fail-closed code. An empty correlationId is intentionally allowed through to
// the database CHECK so failure injection proves transaction rollback after
// the business mutation has already executed inside the transaction.
function requireRequest<T extends CriticalMutationInput>(input: unknown): T {
  if (!input || typeof input !== 'object') throw new Error('CRITICAL_AUDIT_REQUIRED');
  const request = input as Partial<T>;
  if (
    typeof request.actorUserId !== 'string' ||
    request.actorUserId.length === 0 ||
    typeof request.correlationId !== 'string'
  ) {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }
  return request as T;
}

export interface LastAdminChange {
  revokeRoles?: Array<{ userId: string; roleCode: string }>;
  removePermission?: { roleCode: string; permissionCode: string };
}

interface AdminProjection {
  excludedRoleIdsByUser?: Map<string, Set<string>>;
  excludedGrants?: Array<{ roleId: string; permissionId: string }>;
  addedGrants?: Array<{ roleId: string; permissionCode: string }>;
}

interface EffectiveFilter {
  excludedRoleIdsByUser?: Map<string, Set<string>>;
  excludedGrant?: { roleId: string; permissionId: string };
}

// One transaction-scoped advisory lock serializes every mutation that can
// change the last-administrator invariant (role revocation and role permission
// replacement). SERIALIZABLE isolation is the second line of defense; a write
// conflict is retried so no partial state can ever be observed or committed.
function isSerializationConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === 'P2034';
  }
  const message = error instanceof Error ? error.message : String(error);
  return /40001|40P01|could not serialize|deadlock/i.test(message);
}

export class RbacService {
  constructor(private readonly prisma: PrismaClient) {}

  private async criticalTransaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            await tx.$queryRaw`SELECT 1 AS acquired FROM (SELECT pg_advisory_xact_lock(617204, 1)) AS admin_guard`;
            return work(tx);
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        lastError = error;
        if (!isSerializationConflict(error)) throw error;
      }
    }
    throw lastError;
  }

  // Idempotent seed of built-in roles and the approved catalogue. No grants:
  // role_permissions is deliberately left untouched.
  async ensureSeed(): Promise<{ roles: number; permissions: number; grants: number }> {
    for (const code of BUILTIN_ROLE_CODES) {
      await this.prisma.role.upsert({
        where: { code },
        create: { code, name: code, isBuiltin: true },
        update: { isBuiltin: true },
      });
    }
    for (const seed of PERMISSION_CATALOG) {
      const split = seed.code.lastIndexOf(':');
      const resource = split >= 0 ? seed.code.slice(0, split) : seed.code;
      const action = split >= 0 ? seed.code.slice(split + 1) : '';
      await this.prisma.permission.upsert({
        where: { code: seed.code },
        create: {
          code: seed.code,
          description: seed.canonicalCriticalName ?? null,
          isCritical: seed.criticality === 'Critical',
          resource,
          action,
        },
        update: {
          isCritical: seed.criticality === 'Critical',
          resource,
          action,
        },
      });
    }
    return {
      roles: await this.prisma.role.count(),
      permissions: await this.prisma.permission.count(),
      grants: await this.prisma.rolePermission.count(),
    };
  }

  async listRoles() {
    return this.prisma.role.findMany({
      select: { code: true, name: true, isBuiltin: true, isArchived: true },
      orderBy: { code: 'asc' },
    });
  }

  async listPermissions() {
    return this.prisma.permission.findMany({
      select: { code: true, isCritical: true, resource: true, action: true },
      orderBy: { code: 'asc' },
    });
  }

  async listRoleCodesForUser(userId: string, db: DbClient = this.prisma): Promise<string[]> {
    const assignments = await db.userRole.findMany({
      where: { userId, revokedAt: null },
      select: { roleId: true },
    });
    if (assignments.length === 0) return [];
    const roles = await db.role.findMany({
      where: { id: { in: [...new Set(assignments.map((a) => a.roleId))] }, isArchived: false },
      select: { code: true },
    });
    return roles.map((r) => r.code);
  }

  async rolePermissionCodes(roleCode: string, db: DbClient = this.prisma): Promise<string[]> {
    const role = await db.role.findUnique({
      where: { code: roleCode },
      select: { id: true, isArchived: true },
    });
    if (!role || role.isArchived) return [];
    const grants = await db.rolePermission.findMany({
      where: { roleId: role.id },
      select: { permissionId: true },
    });
    if (grants.length === 0) return [];
    const permissions = await db.permission.findMany({
      where: { id: { in: [...new Set(grants.map((g) => g.permissionId))] } },
      select: { code: true },
    });
    return permissions.map((p) => p.code);
  }

  // Additive union of all active, non-archived roles. No deny override and no
  // persistent cache: every call resolves from the database so changes are
  // reflected immediately.
  async getEffectivePermissions(userId: string, db: DbClient = this.prisma): Promise<Set<string>> {
    return this.effectivePermissions(userId, {}, db);
  }

  async hasPermission(userId: string, code: string, db: DbClient = this.prisma): Promise<boolean> {
    return (await this.getEffectivePermissions(userId, db)).has(code);
  }

  classifyCriticalChange(codes: readonly string[]): boolean {
    return codes.some((code) => isCriticalPermissionCode(code));
  }

  // FR-RBAC-04: actor must hold the assignment permission and may only assign
  // a role whose effective permissions are a subset of the actor's own.
  // A missing or archived target is invalid even though rolePermissionCodes()
  // returns an empty set for it; an empty set is not a valid delegation target.
  async assertCanAssignRole(
    actorUserId: string,
    roleCode: string,
    db: DbClient = this.prisma,
  ): Promise<void> {
    const actor = await this.getEffectivePermissions(actorUserId, db);
    if (!actor.has('user:assign-role') && !actor.has('user:assign_role')) {
      throw new Error('PERMISSION_DENIED');
    }
    const targetRole = await db.role.findUnique({
      where: { code: roleCode },
      select: { id: true, isArchived: true },
    });
    if (!targetRole || targetRole.isArchived) {
      throw new Error('INVALID_ASSIGNMENT_TARGET');
    }
    const target = await this.rolePermissionCodes(roleCode, db);
    if (target.some((code) => !actor.has(code))) {
      throw new Error('DELEGATION_DENIED');
    }
  }

  // FR-RBAC-06 projected policy. Temporary eligibility assumption: the current
  // schema has no account-deactivation field or canonical ACTIVE status, so
  // every existing user row is treated as active/eligible. Revisit when account
  // lifecycle is authorized. The whole proposed replacement is evaluated as a
  // single projected state, never one critical permission at a time.
  private async assertProjectedAdminAllows(
    projection: AdminProjection,
    db: DbClient,
  ): Promise<void> {
    const users = await db.user.findMany({ select: { id: true }, orderBy: { id: 'asc' } });
    for (const user of users) {
      const permissions = await this.effectivePermissions(user.id, projection, db);
      if (permissions.has('role:manage') || permissions.has('permission:manage')) return;
    }
    throw new Error('LAST_ADMIN_REQUIRED');
  }

  // Public dry-run policy surface kept for the A3 regression suite. It builds
  // the same projection as the in-transaction mutation guards.
  async assertLastAdminAllows(change: LastAdminChange = {}, db: DbClient = this.prisma): Promise<void> {
    const excludedRoleIdsByUser = new Map<string, Set<string>>();
    for (const revocation of change.revokeRoles ?? []) {
      const role = await db.role.findUnique({
        where: { code: revocation.roleCode },
        select: { id: true },
      });
      if (!role) continue;
      const excluded = excludedRoleIdsByUser.get(revocation.userId) ?? new Set<string>();
      excluded.add(role.id);
      excludedRoleIdsByUser.set(revocation.userId, excluded);
    }

    const excludedGrants: Array<{ roleId: string; permissionId: string }> = [];
    if (change.removePermission) {
      const [role, permission] = await Promise.all([
        db.role.findUnique({
          where: { code: change.removePermission.roleCode },
          select: { id: true },
        }),
        db.permission.findUnique({
          where: { code: change.removePermission.permissionCode },
          select: { id: true },
        }),
      ]);
      if (role && permission) {
        excludedGrants.push({ roleId: role.id, permissionId: permission.id });
      }
    }

    await this.assertProjectedAdminAllows({ excludedRoleIdsByUser, excludedGrants }, db);
  }

  // 1.263 Fase A-C: Super Admin direct, no approval workflow. Both the built-in
  // role and the canonical permission are required for a critical permission
  // set change.
  private async assertSuperAdmin(actorUserId: string, db: DbClient): Promise<void> {
    const roles = await this.listRoleCodesForUser(actorUserId, db);
    if (!roles.includes('SUPER_ADMIN')) throw new Error('PERMISSION_DENIED');
    if (!(await this.hasPermission(actorUserId, 'permission:manage', db))) {
      throw new Error('PERMISSION_DENIED');
    }
  }

  private async activeRoleOrThrow(roleCode: string, db: DbClient = this.prisma): Promise<string> {
    const role = await db.role.findUnique({
      where: { code: roleCode },
      select: { id: true, isArchived: true },
    });
    if (!role || role.isArchived) throw new Error('INVALID_ASSIGNMENT_TARGET');
    return role.id;
  }

  // Role assignment: restricted delegation check + last-admin-safe audit
  // transaction. No HTTP exposure and no default grant is created. The write
  // executes before the audit append; any audit failure rolls both back.
  async assignRole(input: unknown): Promise<{ userId: string; roleCode: string; auditId: string }> {
    const request = requireRequest<AssignRoleInput>(input);
    if (!request.targetUserId || !request.roleCode) {
      throw new Error('CRITICAL_AUDIT_REQUIRED');
    }

    return this.criticalTransaction(async (tx) => {
      await this.assertCanAssignRole(request.actorUserId, request.roleCode, tx);
      const roleId = await this.activeRoleOrThrow(request.roleCode, tx);
      const user = await tx.user.findUnique({
        where: { id: request.targetUserId },
        select: { id: true },
      });
      if (!user) throw new Error('TARGET_USER_NOT_FOUND');

      await tx.userRole.upsert({
        where: { userId_roleId: { userId: request.targetUserId, roleId } },
        create: { userId: request.targetUserId, roleId },
        update: { revokedAt: null, assignedAt: new Date() },
      });
      const audit = await new AuditService(tx).append({
        correlationId: request.correlationId,
        actorType: 'USER',
        actorId: request.actorUserId,
        action: AUDIT_ACTIONS.ROLE_ASSIGNED,
        targetType: 'USER',
        targetId: request.targetUserId,
        beforeAfter: { after: { userId: request.targetUserId, roleCode: request.roleCode } },
      });
      return { userId: request.targetUserId, roleCode: request.roleCode, auditId: audit.id };
    });
  }

  // Critical permission set replacement: Super Admin direct + a single
  // projected last-admin guard + fail-closed audit append in one transaction.
  async replaceRolePermissions(
    input: unknown,
  ): Promise<{ roleCode: string; auditId: string }> {
    const request = requireRequest<ReplaceRolePermissionsInput>(input);
    if (!request.roleCode || !Array.isArray(request.permissionCodes)) {
      throw new Error('CRITICAL_AUDIT_REQUIRED');
    }

    return this.criticalTransaction(async (tx) => {
      await this.assertSuperAdmin(request.actorUserId, tx);
      const roleId = await this.activeRoleOrThrow(request.roleCode, tx);
      const requested = [...new Set(request.permissionCodes)];
      const permissions = await tx.permission.findMany({
        where: { code: { in: requested } },
        select: { id: true, code: true },
      });
      if (permissions.length !== requested.length) throw new Error('INVALID_PERMISSION_CODE');

      const currentGrants = await tx.rolePermission.findMany({
        where: { roleId },
        select: { permissionId: true },
      });
      const currentPermissions = await tx.permission.findMany({
        where: { id: { in: [...new Set(currentGrants.map((g) => g.permissionId))] } },
        select: { id: true, code: true },
      });
      const before = currentPermissions.map((p) => p.code).sort();
      const after = [...requested].sort();
      const removedGrants = currentPermissions
        .filter((p) => !requested.includes(p.code))
        .map((p) => ({ roleId, permissionId: p.id }));
      const addedGrants = requested
        .filter((code) => !before.includes(code))
        .map((code) => ({ roleId, permissionCode: code }));

      // One projected state: removing role:manage and permission:manage together
      // is judged once, against the complete replacement proposal.
      await this.assertProjectedAdminAllows({ excludedGrants: removedGrants, addedGrants }, tx);

      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({ roleId, permissionId: permission.id })),
        });
      }
      const audit = await new AuditService(tx).append({
        correlationId: request.correlationId,
        actorType: 'USER',
        actorId: request.actorUserId,
        action: AUDIT_ACTIONS.ROLE_PERMISSIONS_REPLACED,
        targetType: 'ROLE',
        targetId: roleId,
        beforeAfter: {
          before: { permissionCodes: before },
          after: { permissionCodes: after },
        },
      });
      return { roleCode: request.roleCode, auditId: audit.id };
    });
  }

  async revokeRole(input: unknown): Promise<{ userId: string; roleCode: string; auditId: string }> {
    const request = requireRequest<RevokeRoleInput>(input);
    if (!request.targetUserId || !request.roleCode) {
      throw new Error('CRITICAL_AUDIT_REQUIRED');
    }

    return this.criticalTransaction(async (tx) => {
      const roleId = await this.activeRoleOrThrow(request.roleCode, tx);
      // The invariant is checked first: a concurrent revocation that would
      // remove the final administrator is denied even when the caller's own
      // delegation would also disappear as a result of the competing write.
      const excludedRoleIdsByUser = new Map<string, Set<string>>([
        [request.targetUserId, new Set([roleId])],
      ]);
      await this.assertProjectedAdminAllows({ excludedRoleIdsByUser }, tx);
      await this.assertCanAssignRole(request.actorUserId, request.roleCode, tx);
      const user = await tx.user.findUnique({
        where: { id: request.targetUserId },
        select: { id: true },
      });
      if (!user) throw new Error('TARGET_USER_NOT_FOUND');

      const assignment = await tx.userRole.findUnique({
        where: { userId_roleId: { userId: request.targetUserId, roleId } },
        select: { revokedAt: true },
      });
      if (!assignment || assignment.revokedAt !== null) {
        throw new Error('ROLE_ASSIGNMENT_NOT_FOUND');
      }

      const revoked = await tx.userRole.updateMany({
        where: { userId: request.targetUserId, roleId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count !== 1) throw new Error('ROLE_ASSIGNMENT_NOT_FOUND');

      const audit = await new AuditService(tx).append({
        correlationId: request.correlationId,
        actorType: 'USER',
        actorId: request.actorUserId,
        action: AUDIT_ACTIONS.ROLE_REVOKED,
        targetType: 'USER',
        targetId: request.targetUserId,
        beforeAfter: { before: { userId: request.targetUserId, roleCode: request.roleCode } },
      });
      return { userId: request.targetUserId, roleCode: request.roleCode, auditId: audit.id };
    });
  }

  // A2 account lifecycle is not available in the current User model (no
  // deactivation field or canonical ACTIVE status). These remain fail-closed;
  // A3a does not invent a lifecycle transition.
  async deactivateUser(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  async reactivateUser(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  private async effectivePermissions(
    userId: string,
    filter: EffectiveFilter & AdminProjection = {},
    db: DbClient = this.prisma,
  ): Promise<Set<string>> {
    const assignments = await db.userRole.findMany({
      where: { userId, revokedAt: null },
      select: { roleId: true },
    });
    const excluded = filter.excludedRoleIdsByUser?.get(userId);
    const roleIds = [
      ...new Set(
        assignments.filter((a) => !excluded?.has(a.roleId)).map((a) => a.roleId),
      ),
    ];
    if (roleIds.length === 0) return new Set<string>();

    const roles = await db.role.findMany({
      where: { id: { in: roleIds }, isArchived: false },
      select: { id: true },
    });
    if (roles.length === 0) return new Set<string>();
    const activeRoleIds = new Set(roles.map((r) => r.id));
    const excludedGrants = filter.excludedGrants ?? [];
    const addedGrants = filter.addedGrants ?? [];

    const grants = await db.rolePermission.findMany({
      where: { roleId: { in: [...activeRoleIds] } },
      select: { roleId: true, permissionId: true },
    });
    const applied = grants.filter(
      (g) =>
        !(
          filter.excludedGrant &&
          g.roleId === filter.excludedGrant.roleId &&
          g.permissionId === filter.excludedGrant.permissionId
        ) &&
        !excludedGrants.some(
          (e) => e.roleId === g.roleId && e.permissionId === g.permissionId,
        ),
    );
    const permissionIds = [...new Set(applied.map((g) => g.permissionId))];
    const permissions = await db.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { code: true },
    });
    const codes = new Set(permissions.map((p) => p.code));
    for (const added of addedGrants) {
      if (activeRoleIds.has(added.roleId)) codes.add(added.permissionCode);
    }
    return codes;
  }
}
