// A2a one-time token service. Only SHA-256 hashes are persisted.
// Raw tokens are returned internally for a future email adapter and for
// isolated tests; they are never written to DB, API responses, or logs.
import { createHash, randomBytes } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';

export type TokenPurpose = 'VERIFY_EMAIL' | 'SET_PASSWORD' | 'RESET_PASSWORD';
type DbClient = PrismaClient | Prisma.TransactionClient;

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export class TokenService {
  constructor(private readonly db: DbClient) {}

  hash(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async issue(
    purpose: TokenPurpose,
    userId: string,
  ): Promise<{ rawToken: string; id: string; expiresAt: Date }> {
    const rawToken = randomBytes(32).toString('base64url');
    const record = await this.db.oneTimeToken.create({
      data: {
        type: purpose,
        tokenHash: this.hash(rawToken),
        userId,
        expiresAt: new Date(Date.now() + TWENTY_FOUR_HOURS_MS),
      },
    });
    return { rawToken, id: record.id, expiresAt: record.expiresAt };
  }

  // Atomic conditional UPDATE: only one caller can claim an unused,
  // unexpired token. The caller wraps this in a transaction when it also
  // mutates the user row.
  async consume(rawToken: string, purpose: TokenPurpose): Promise<string | null> {
    const tokenHash = this.hash(rawToken);
    const rows = await this.db.$queryRaw<Array<{ user_id: string | null }>>`
      UPDATE one_time_tokens
         SET used_at = now()
       WHERE token_hash = ${tokenHash}
         AND type = ${purpose}::one_time_token_type
         AND user_id IS NOT NULL
         AND used_at IS NULL
         AND expires_at > now()
      RETURNING user_id`;
    return rows.length === 0 ? null : rows[0].user_id;
  }
}
