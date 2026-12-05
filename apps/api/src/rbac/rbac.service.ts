// A3 RBAC basic — service layer only. No controller, HTTP route, session,
// authentication guard, audit implementation, persistent cache or migration.
// Built on the A1 tables (users, roles, permissions, user_roles,
// role_permissions) and the A2a account services. All actual mutations fail
// closed until A3a Audit Minimum is implemented.
import { PrismaClient } from '@prisma/client';
import {
  BUILTIN_ROLE_CODES,
  PERMISSION_CATALOG,
  isCriticalPermissionCode,
} from './permission-catalog';

export interface LastAdminChange {
  revokeRoles?: Array<{ userId: string; roleCode: string }>;
  removePermission?: { roleCode: string; permissionCode: string };
}

interface EffectiveFilter {
  excludedRoleIdsByUser?: Map<string, Set<string>>;
  excludedGrant?: { roleId: string; permissionId: string };
}

export class RbacService {
  constructor(private readonly prisma: PrismaClient) {}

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

  async listRoleCodesForUser(userId: string): Promise<string[]> {
    const assignments = await this.prisma.userRole.findMany({
      where: { userId, revokedAt: null },
      select: { roleId: true },
    });
    if (assignments.length === 0) return [];
    const roles = await this.prisma.role.findMany({
      where: { id: { in: [...new Set(assignments.map((a) => a.roleId))] }, isArchived: false },
      select: { code: true },
    });
    return roles.map((r) => r.code);
  }

  async rolePermissionCodes(roleCode: string): Promise<string[]> {
    const role = await this.prisma.role.findUnique({
      where: { code: roleCode },
      select: { id: true, isArchived: true },
    });
    if (!role || role.isArchived) return [];
    const grants = await this.prisma.rolePermission.findMany({
      where: { roleId: role.id },
      select: { permissionId: true },
    });
    if (grants.length === 0) return [];
    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: [...new Set(grants.map((g) => g.permissionId))] } },
      select: { code: true },
    });
    return permissions.map((p) => p.code);
  }

  // Additive union of all active, non-archived roles. No deny override and no
  // persistent cache: every call resolves from the database so changes are
  // reflected immediately.
  async getEffectivePermissions(userId: string): Promise<Set<string>> {
    return this.effectivePermissions(userId);
  }

  async hasPermission(userId: string, code: string): Promise<boolean> {
    return (await this.getEffectivePermissions(userId)).has(code);
  }

  classifyCriticalChange(codes: readonly string[]): boolean {
    return codes.some((code) => isCriticalPermissionCode(code));
  }

  // FR-RBAC-04: actor must hold the assignment permission and may only assign
  // a role whose effective permissions are a subset of the actor's own.
  // A missing or archived target is invalid even though rolePermissionCodes()
  // returns an empty set for it; an empty set is not a valid delegation target.
  async assertCanAssignRole(actorUserId: string, roleCode: string): Promise<void> {
    const actor = await this.getEffectivePermissions(actorUserId);
    if (!actor.has('user:assign-role') && !actor.has('user:assign_role')) {
      throw new Error('PERMISSION_DENIED');
    }
    const targetRole = await this.prisma.role.findUnique({
      where: { code: roleCode },
      select: { id: true, isArchived: true },
    });
    if (!targetRole || targetRole.isArchived) {
      throw new Error('INVALID_ASSIGNMENT_TARGET');
    }
    const target = await this.rolePermissionCodes(roleCode);
    if (target.some((code) => !actor.has(code))) {
      throw new Error('DELEGATION_DENIED');
    }
  }

  // FR-RBAC-06 dry-run policy only. Temporary eligibility assumption: the
  // current schema has no account-deactivation field or canonical ACTIVE
  // status, so every existing user row is treated as active/eligible. This
  // limitation must be revisited when account lifecycle work is authorized;
  // this method does not authorize or perform any mutation.
  async assertLastAdminAllows(change: LastAdminChange = {}): Promise<void> {
    const excludedRoleIdsByUser = new Map<string, Set<string>>();
    for (const revocation of change.revokeRoles ?? []) {
      const role = await this.prisma.role.findUnique({
        where: { code: revocation.roleCode },
        select: { id: true },
      });
      if (!role) continue;
      const excluded = excludedRoleIdsByUser.get(revocation.userId) ?? new Set<string>();
      excluded.add(role.id);
      excludedRoleIdsByUser.set(revocation.userId, excluded);
    }

    let excludedGrant: { roleId: string; permissionId: string } | undefined;
    if (change.removePermission) {
      const [role, permission] = await Promise.all([
        this.prisma.role.findUnique({
          where: { code: change.removePermission.roleCode },
          select: { id: true },
        }),
        this.prisma.permission.findUnique({
          where: { code: change.removePermission.permissionCode },
          select: { id: true },
        }),
      ]);
      if (role && permission) excludedGrant = { roleId: role.id, permissionId: permission.id };
    }

    const users = await this.prisma.user.findMany({ select: { id: true } });
    let remainingAdmins = 0;
    for (const user of users) {
      const permissions = await this.effectivePermissions(user.id, {
        excludedRoleIdsByUser,
        excludedGrant,
      });
      if (permissions.has('role:manage') || permissions.has('permission:manage')) {
        remainingAdmins += 1;
      }
    }
    if (remainingAdmins === 0) throw new Error('LAST_ADMIN_REQUIRED');
  }

  // Critical mutations (1.263): Super Admin direct + Audit Log, no approval
  // workflow in Fase A-C. A3a Audit Minimum does not exist yet, and the
  // AUDIT-01 fail-closed status conflict is unresolved, so these refuse.
  async assignRole(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  async replaceRolePermissions(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  async revokeRole(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  async deactivateUser(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  async reactivateUser(_input: unknown): Promise<never> {
    throw new Error('CRITICAL_AUDIT_REQUIRED');
  }

  private async effectivePermissions(
    userId: string,
    filter: EffectiveFilter = {},
  ): Promise<Set<string>> {
    const assignments = await this.prisma.userRole.findMany({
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

    const roles = await this.prisma.role.findMany({
      where: { id: { in: roleIds }, isArchived: false },
      select: { id: true },
    });
    if (roles.length === 0) return new Set<string>();

    const grants = await this.prisma.rolePermission.findMany({
      where: { roleId: { in: roles.map((r) => r.id) } },
      select: { roleId: true, permissionId: true },
    });
    const applied = grants.filter(
      (g) =>
        !(
          filter.excludedGrant &&
          g.roleId === filter.excludedGrant.roleId &&
          g.permissionId === filter.excludedGrant.permissionId
        ),
    );
    const permissionIds = [...new Set(applied.map((g) => g.permissionId))];
    if (permissionIds.length === 0) return new Set<string>();

    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { code: true },
    });
    return new Set(permissions.map((p) => p.code));
  }
}
