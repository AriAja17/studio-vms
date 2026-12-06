// A4 (MVP H1) server-side session service.
// Raw tokens are returned only to the caller that sets the cookie; only their
// SHA-256 hash is ever persisted. No session TTL/revocation policy is invented
// beyond the Owner-approved MVP decision (WF-19): 7-day absolute TTL, logout
// deletes the row.
import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'vms_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface ValidatedSession {
  sessionId: string;
  userId: string;
  expiresAt: Date;
}

// Manual cookie parsing (no cookie-parser dependency). First occurrence wins;
// values are percent-decoded when possible. Our opaque tokens are base64url and
// never need decoding, so this stays tolerant of non-encoded values.
export function parseCookieHeader(header?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (!name || name in result) continue;
    const rawValue = part.slice(separator + 1).trim();
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }
  return result;
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaClient) {}

  hash(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async issue(userId: string): Promise<{ rawToken: string; expiresAt: Date }> {
    const rawToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.prisma.authSession.create({
      data: { userId, sessionHash: this.hash(rawToken), expiresAt },
    });
    return { rawToken, expiresAt };
  }

  async validate(rawToken: string): Promise<ValidatedSession | null> {
    if (!rawToken) return null;
    const session = await this.prisma.authSession.findFirst({
      where: { sessionHash: this.hash(rawToken), expiresAt: { gt: new Date() } },
    });
    if (!session) return null;
    return { sessionId: session.id, userId: session.userId, expiresAt: session.expiresAt };
  }

  async revoke(rawToken: string): Promise<void> {
    if (!rawToken) return;
    await this.prisma.authSession.deleteMany({
      where: { sessionHash: this.hash(rawToken) },
    });
  }

  // Revoke EVERY auth session for a user (e.g. after password reset).
  async revokeAllForUser(userId: string): Promise<void> {
    if (!userId) return;
    await this.prisma.authSession.deleteMany({ where: { userId } });
  }
}
