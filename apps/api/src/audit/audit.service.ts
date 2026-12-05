// A3a minimum audit service. Append-only is enforced by the migration trigger.
// No HTTP, middleware, async logger, hash-chain or request/session dependency.
// Callers must pass an explicit correlationId and a transaction client so an
// audit row cannot be committed independently of the critical mutation it
// describes.
import { Prisma } from '@prisma/client';

export const AUDIT_ACTIONS = {
  ROLE_ASSIGNED: 'RBAC_ROLE_ASSIGNED',
  ROLE_REVOKED: 'RBAC_ROLE_REVOKED',
  ROLE_PERMISSIONS_REPLACED: 'RBAC_ROLE_PERMISSIONS_REPLACED',
} as const;

export interface AuditBeforeAfter {
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}

export interface AppendAuditInput {
  correlationId: string;
  actorType: string;
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  beforeAfter?: AuditBeforeAfter;
}

// Strict allowlist. A metadata key is serialized only when its value matches
// the declared shape: a scalar string or an explicitly supported array whose
// every element is a safe string. Generic free text (`note`, `reason`) and
// every unlisted key are dropped. Nested objects, arbitrary arrays, null and
// other unknown value types are discarded rather than stringified.
type MetadataShape = 'string' | 'stringArray';

const ALLOWED_METADATA: ReadonlyMap<string, MetadataShape> = new Map([
  ['userId', 'string'],
  ['roleCode', 'string'],
  ['roleIds', 'stringArray'],
  ['permissionCode', 'string'],
  ['permissionCodes', 'stringArray'],
  ['accountStatus', 'string'],
  ['emailVerifiedAt', 'string'],
  ['status', 'string'],
]);

// Detect credential material even when it is placed inside an otherwise
// allowed string field. Matching values are replaced, never persisted as-is.
const SECRET_PATTERNS: readonly RegExp[] = [
  /["']?\b(password|passwd|pwd|secret|token|signature|credential|api[_-]?key|private[_-]?key|authorization)\b["']?\s*[:=]/i,
  /\bBearer\s+\S+/i,
  /\b(sk|ghp|gho|ghu|ghs|ghr|xox[baprs]|AKIA)[-_A-Za-z0-9]{8,}/i,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
];

function isSecretLike(value: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(value));
}

function cleanValue(shape: MetadataShape, value: unknown): string | string[] | undefined {
  if (shape === 'string') {
    if (typeof value !== 'string') return undefined;
    return isSecretLike(value) ? '[REDACTED]' : value;
  }
  if (!Array.isArray(value)) return undefined;
  const safe: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return undefined;
    safe.push(isSecretLike(item) ? '[REDACTED]' : item);
  }
  return safe;
}

function cleanSide(side: Record<string, unknown> | undefined): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(side ?? {})) {
    const shape = ALLOWED_METADATA.get(key);
    if (!shape) continue;
    const cleaned = cleanValue(shape, value);
    if (cleaned === undefined) continue;
    clean[key] = cleaned;
  }
  return clean;
}

export function redactSummary(beforeAfter?: AuditBeforeAfter): string {
  return JSON.stringify({
    before: cleanSide(beforeAfter?.before),
    after: cleanSide(beforeAfter?.after),
  });
}

export class AuditService {
  constructor(private readonly db: Prisma.TransactionClient) {}

  async append(input: AppendAuditInput): Promise<{ id: string }> {
    return this.db.auditLogEntry.create({
      data: {
        occurredAt: new Date(),
        actorType: input.actorType,
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        beforeAfterSummaryRedacted: redactSummary(input.beforeAfter),
        correlationId: input.correlationId,
      },
      select: { id: true },
    });
  }
}
