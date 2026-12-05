// A3 RBAC basic — approved Fase A permission catalogue (seed basis only).
// Source: docs/design/VMS_RBAC_Permission_Matrix_v0_2.md §5, OI-12/OI-13
// Disetujui Project Owner (Ari) 4 Des 2026. Approved codes are NOT role grants.
// No role_permissions rows are created by the seed.
export type Criticality = 'Critical' | 'Sensitive' | 'Non-critical';

export interface PermissionSeed {
  code: string;
  criticality: Criticality;
  canonicalCriticalName?: string;
}

export const BUILTIN_ROLE_CODES = [
  'SUPER_ADMIN',
  'MANAGER',
  'STAFF',
  'CUSTOMER',
] as const;

// FR-RBAC-07 canonical names, preserved exactly as written in the SRS.
// The implementation slug `user:assign-role` is intentionally NOT substituted
// for the canonical `user:assign_role` in this shared contract.
export const CANONICAL_CRITICAL_NAMES = [
  'role:manage',
  'permission:manage',
  'user:assign_role',
  'user:deactivate',
  'user:reactivate',
  'role:rollback',
] as const;

export const PERMISSION_CATALOG: PermissionSeed[] = [
  { code: 'public:studio:read', criticality: 'Non-critical' },
  { code: 'customer:account:create-assisted', criticality: 'Sensitive' },
  { code: 'account:read-own', criticality: 'Non-critical' },
  { code: 'user:deactivate', criticality: 'Critical', canonicalCriticalName: 'user:deactivate' },
  { code: 'user:reactivate', criticality: 'Critical', canonicalCriticalName: 'user:reactivate' },
  { code: 'studio:read', criticality: 'Non-critical' },
  { code: 'studio:create', criticality: 'Non-critical' },
  { code: 'studio:hours:manage', criticality: 'Sensitive' },
  { code: 'studio:block:create', criticality: 'Sensitive' },
  { code: 'studio:facility:manage', criticality: 'Sensitive' },
  { code: 'equipment:read', criticality: 'Non-critical' },
  { code: 'equipment:block:manage', criticality: 'Sensitive' },
  { code: 'booking:create:assisted', criticality: 'Sensitive' },
  { code: 'booking:read-own', criticality: 'Non-critical' },
  { code: 'booking:read-operational', criticality: 'Non-critical' },
  { code: 'booking:cancel:own', criticality: 'Non-critical' },
  { code: 'booking:cancel:manage', criticality: 'Sensitive' },
  { code: 'booking:reschedule:own', criticality: 'Non-critical' },
  { code: 'booking:reschedule:approve', criticality: 'Sensitive' },
  { code: 'payment:read-own', criticality: 'Sensitive' },
  { code: 'payment:refund:manage', criticality: 'Sensitive' },
  { code: 'payment:dp-config:manage', criticality: 'Sensitive' },
  { code: 'store-credit:read-own', criticality: 'Sensitive' },
  { code: 'store-credit:adjust', criticality: 'Sensitive' },
  { code: 'operations:checkin:validate', criticality: 'Non-critical' },
  { code: 'operations:equipment-handover', criticality: 'Non-critical' },
  { code: 'operations:damage:record', criticality: 'Non-critical' },
  { code: 'operations:dispute:decide', criticality: 'Sensitive' },
  { code: 'operations:checkout:complete', criticality: 'Sensitive' },
  { code: 'reports:read:operational', criticality: 'Sensitive' },
  { code: 'audit:read', criticality: 'Sensitive' },
  { code: 'role:manage', criticality: 'Critical', canonicalCriticalName: 'role:manage' },
  { code: 'permission:manage', criticality: 'Critical', canonicalCriticalName: 'permission:manage' },
  { code: 'rbac:request:approve', criticality: 'Sensitive' },
  { code: 'role:rollback', criticality: 'Critical', canonicalCriticalName: 'role:rollback' },
  { code: 'system:security-incident:manage', criticality: 'Sensitive' },
  { code: 'studio:update', criticality: 'Sensitive' },
  { code: 'studio:block:resolve', criticality: 'Sensitive' },
  { code: 'equipment:manage', criticality: 'Sensitive' },
  { code: 'payment:read-business', criticality: 'Sensitive' },
  { code: 'reports:read:financial', criticality: 'Sensitive' },
  { code: 'audit:export', criticality: 'Sensitive' },
  {
    code: 'user:assign-role',
    criticality: 'Critical',
    canonicalCriticalName: 'user:assign_role',
  },
  { code: 'customer:lookup', criticality: 'Sensitive' },
  { code: 'account:invite', criticality: 'Sensitive' },
  { code: 'account:invite:resend', criticality: 'Sensitive' },
  { code: 'store-credit:apply', criticality: 'Sensitive' },
  { code: 'operations:overtime:decide', criticality: 'Sensitive' },
  { code: 'operations:noshow:mark', criticality: 'Sensitive' },
  { code: 'payment:dp-config:read', criticality: 'Non-critical' },
  { code: 'order:create', criticality: 'Sensitive' },
  { code: 'order:read-own', criticality: 'Non-critical' },
  { code: 'order:read-business', criticality: 'Sensitive' },
  { code: 'availability:check', criticality: 'Non-critical' },
  { code: 'refund:read', criticality: 'Sensitive' },
  { code: 'refund:manage', criticality: 'Sensitive' },
  { code: 'role:read', criticality: 'Non-critical' },
  { code: 'permission:read', criticality: 'Non-critical' },
  { code: 'payment:initiate', criticality: 'Sensitive' },
  { code: 'payment:quote', criticality: 'Non-critical' },
  { code: 'notification:read', criticality: 'Non-critical' },
  { code: 'account:read', criticality: 'Non-critical' },
  { code: 'equipment:read-public', criticality: 'Non-critical' },
];

// Critical classifier covers the six canonical names and the approved catalogue
// codes flagged Critical (including the `user:assign-role` implementation slug).
const CRITICAL_CODES = new Set<string>([
  ...CANONICAL_CRITICAL_NAMES,
  ...PERMISSION_CATALOG.filter((p) => p.criticality === 'Critical').map((p) => p.code),
]);

export function isCriticalPermissionCode(code: string): boolean {
  return CRITICAL_CODES.has(code);
}
