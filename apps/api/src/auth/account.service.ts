// A2 account services. Library/service layer only: no controllers or
// public HTTP routes in this increment. No session, OTP, invitation, or
// deactivation/reactivation lifecycle. Customer email verification follows
// WF-16: atomic token consume + emailVerifiedAt + PENDING_VERIFICATION -> ACTIVE.
// Token delivery uses an explicit TokenDeliveryPort (external email adapter may
// be configured); no delivery secrets/tokens are returned or logged by this service.
import { PrismaClient } from '@prisma/client';
import { PasswordService } from './password.service';
import {
  TOKEN_DELIVERY_NOT_CONFIGURED,
  TokenDeliveryPort,
  assertTokenDeliveryConfigured,
} from './token-delivery';
import { TokenPurpose, TokenService } from './token.service';

export interface CustomerRegistrationInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface AssistedCustomerInput {
  fullName?: string;
  email: string;
  phone?: string;
}

export interface RegisterCustomerResult {
  userId: string;
  accountStatus: string;
}

export interface AssistedCustomerResult {
  userId: string;
  created: boolean;
  accountStatus: string;
}

export interface PasswordResetRequestResult {
  accepted: true;
}

function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`INVALID_${field}`);
  }
  return value.trim();
}

function normalizeEmail(value: unknown): string {
  const email = requireText(value, 'EMAIL').toLowerCase();
  if (!email.includes('@')) throw new Error('INVALID_EMAIL');
  return email;
}

// Basic safe input handling only. A documented password policy is deferred.
function validatePasswordInput(value: unknown): string {
  const password = requireText(value, 'PASSWORD');
  if (password.length > 1024) throw new Error('INVALID_PASSWORD');
  return password;
}

function emitOperationalSignal(code: string): void {
  // Sanitized operational signal: stable code only. No email, user ID, token,
  // hash, or message body.
  console.error(JSON.stringify({ signal: 'account.operational', code }));
}

// Fixed dummy scrypt hash (of a fixed throwaway password) used to equalize scrypt
// verify timing for missing/ineligible accounts, removing the login timing oracle
// noted in the round-1 review (F3). Unknown/ineligible paths now run the same scrypt
// verification as a valid password check before returning the generic null.
const DUMMY_PASSWORD_HASH =
  'scrypt$8091186f65d3d625b3008bd00e87c845$4c0711b35b8ee75f1f3bc46468b5a85212dc7122e1eceff9416669db2ac34fbfe9acb2609a5b8e69e38c948421678c8106eae3802c9f11869c4cc9b94144e999';

export class AccountService {
  private readonly passwords: PasswordService;
  private readonly tokens: TokenService;
  private readonly delivery: TokenDeliveryPort;

  constructor(
    private readonly prisma: PrismaClient,
    passwords: PasswordService | undefined,
    delivery: TokenDeliveryPort,
  ) {
    // Fail closed before any token-issuing operation: missing delivery must not
    // silently discard verification/setup/reset tokens or create unusable state.
    assertTokenDeliveryConfigured(delivery);
    this.passwords = passwords ?? new PasswordService();
    this.tokens = new TokenService(prisma);
    this.delivery = delivery;
  }

  async registerCustomer(
    input: CustomerRegistrationInput,
  ): Promise<RegisterCustomerResult> {
    assertTokenDeliveryConfigured(this.delivery);
    const email = normalizeEmail(input.email);
    const fullName = requireText(input.fullName, 'FULL_NAME');
    const passwordHash = await this.passwords.hash(validatePasswordInput(input.password));
    const user = await this.prisma.user.create({
      data: {
        fullName,
        email,
        phone: input.phone ?? null,
        passwordHash,
        accountStatus: 'PENDING_VERIFICATION',
      },
    });
    const verification = await this.tokens.issue('VERIFY_EMAIL', user.id);
    // Raw token crosses only the explicit internal delivery boundary.
    await this.delivery.deliver({
      purpose: 'VERIFY_EMAIL',
      userId: user.id,
      email,
      rawToken: verification.rawToken,
      expiresAt: verification.expiresAt,
    });
    return { userId: user.id, accountStatus: user.accountStatus };
  }

  // Service only. No HTTP route: Staff/Manager endpoint waits for A3 guards.
  async findOrCreateAssistedCustomer(
    input: AssistedCustomerInput,
  ): Promise<AssistedCustomerResult> {
    assertTokenDeliveryConfigured(this.delivery);
    const email = normalizeEmail(input.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      return {
        userId: existing.id,
        created: false,
        accountStatus: existing.accountStatus,
      };
    }
    // fullName is required when creating a new customer; not needed for lookup.
    const fullName = requireText(input.fullName, 'FULL_NAME');
    let user;
    try {
      user = await this.prisma.user.create({
        data: {
          fullName,
          email,
          phone: input.phone ?? null,
          passwordHash: null,
          accountStatus: 'PENDING_VERIFICATION',
        },
      });
    } catch (error) {
      const raced = await this.prisma.user.findUnique({ where: { email } });
      if (raced) {
        return {
          userId: raced.id,
          created: false,
          accountStatus: raced.accountStatus,
        };
      }
      throw error;
    }
    const verification = await this.tokens.issue('VERIFY_EMAIL', user.id);
    await this.delivery.deliver({
      purpose: 'VERIFY_EMAIL',
      userId: user.id,
      email,
      rawToken: verification.rawToken,
      expiresAt: verification.expiresAt,
    });
    const setup = await this.tokens.issue('SET_PASSWORD', user.id);
    await this.delivery.deliver({
      purpose: 'SET_PASSWORD',
      userId: user.id,
      email,
      rawToken: setup.rawToken,
      expiresAt: setup.expiresAt,
    });
    return {
      userId: user.id,
      created: true,
      accountStatus: user.accountStatus,
    };
  }

  // WF-16: successful verification atomically consumes the one-time token,
  // sets emailVerifiedAt, and transitions PENDING_VERIFICATION -> ACTIVE.
  // Only an account currently in PENDING_VERIFICATION is eligible. Non-pending
  // states (including deactivated) are never activated/reactivated and their
  // status is never overwritten. If a valid token is presented for a non-pending
  // account, the transaction rolls back so the token is not burned.
  async verifyEmail(
    rawToken: string,
  ): Promise<{ userId: string; emailVerifiedAt: Date } | null> {
    const NOT_ELIGIBLE = 'EMAIL_VERIFICATION_NOT_ELIGIBLE';
    try {
      return await this.prisma.$transaction(async (tx) => {
        const userId = await new TokenService(tx).consume(rawToken, 'VERIFY_EMAIL');
        if (!userId) return null;
        const verifiedAt = new Date();
        const updated = await tx.user.updateMany({
          where: { id: userId, accountStatus: 'PENDING_VERIFICATION' },
          data: { emailVerifiedAt: verifiedAt, accountStatus: 'ACTIVE' },
        });
        if (updated.count !== 1) {
          // Eligible guard failed (account not PENDING_VERIFICATION). Roll back
          // token consumption and do not mutate account state.
          throw new Error(NOT_ELIGIBLE);
        }
        return { userId, emailVerifiedAt: verifiedAt };
      });
    } catch (err) {
      if (err instanceof Error && err.message === NOT_ELIGIBLE) return null;
      throw err;
    }
  }

  async setupPassword(rawToken: string, password: string): Promise<{ userId: string } | null> {
    return this.setPasswordWithPurpose(rawToken, password, 'SET_PASSWORD');
  }

  async resetPassword(rawToken: string, password: string): Promise<{ userId: string } | null> {
    return this.setPasswordWithPurpose(rawToken, password, 'RESET_PASSWORD');
  }

  // Enumeration-safe: identical safe shape whether or not the account exists,
  // including when delivery fails for a known account. `accepted: true` means
  // the request was accepted, not that SMTP delivered the message.
  // B2: enumeration-safe resend of VERIFY_EMAIL. Always resolves; only issues
  // + delivers a new token when the user exists and is PENDING_VERIFICATION.
  // Never reveals account existence/status. Delivery failure swallowed (sanitized
  // signal) to preserve always-accepted shape.
  async resendVerification(email: string): Promise<void> {
    assertTokenDeliveryConfigured(this.delivery);
    const normalized = normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user || user.accountStatus !== 'PENDING_VERIFICATION') return;
    const verification = await this.tokens.issue('VERIFY_EMAIL', user.id);
    try {
      await this.delivery.deliver({
        purpose: 'VERIFY_EMAIL',
        userId: user.id,
        email: normalized,
        rawToken: verification.rawToken,
        expiresAt: verification.expiresAt,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_DELIVERY_FAILED') {
        emitOperationalSignal('VERIFY_EMAIL_RESEND_DELIVERY_FAILED');
        return;
      }
      throw err;
    }
  }

  async requestPasswordReset(email: string): Promise<PasswordResetRequestResult> {
    assertTokenDeliveryConfigured(this.delivery);
    const normalized = normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) return { accepted: true };
    const reset = await this.tokens.issue('RESET_PASSWORD', user.id);
    try {
      await this.delivery.deliver({
        purpose: 'RESET_PASSWORD',
        userId: user.id,
        email: normalized,
        rawToken: reset.rawToken,
        expiresAt: reset.expiresAt,
      });
    } catch (err) {
      // Preserve enumeration safety: known-account delivery failure returns the
      // same safe shape as unknown-account requests. Only swallow the stable
      // delivery failure; unrelated DB/programming errors still propagate.
      if (err instanceof Error && err.message === 'EMAIL_DELIVERY_FAILED') {
        emitOperationalSignal('PASSWORD_RESET_DELIVERY_FAILED');
        return { accepted: true };
      }
      throw err;
    }
    return { accepted: true };
  }

  // A4 (MVP H1): credential authentication. Returns null for EVERY failure
  // (unknown email, inactive/unverified account, unset password, wrong
  // password) so callers cannot enumerate accounts. Missing/ineligible paths run
  // a scrypt verify against a fixed dummy hash (timing equalisation) before the
  // generic null.
  async authenticate(
    email: string,
    password: string,
  ): Promise<{
    id: string;
    fullName: string;
    email: string;
    accountStatus: string;
  } | null> {
    let normalized: string;
    let value: string;
    try {
      normalized = normalizeEmail(email);
      value = validatePasswordInput(password);
    } catch {
      return null;
    }

    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    const missingOrInactive =
      !user ||
      user.accountStatus !== 'ACTIVE' ||
      user.emailVerifiedAt === null ||
      !user.passwordHash;
    if (missingOrInactive) {
      // Timing equalisation: missing/ineligible accounts run the same scrypt verify
      // against a fixed dummy hash before returning the generic null (no enumeration).
      await this.passwords.verify(value, DUMMY_PASSWORD_HASH);
      return null;
    }
    if (!(await this.passwords.verify(value, user.passwordHash))) return null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      accountStatus: user.accountStatus,
    };
  }

  async verifyPassword(userId: string, password: string): Promise<boolean> {
    const value = validatePasswordInput(password);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) return false;
    return this.passwords.verify(value, user.passwordHash);
  }

  private async setPasswordWithPurpose(
    rawToken: string,
    password: string,
    purpose: TokenPurpose,
  ): Promise<{ userId: string } | null> {
    const passwordHash = await this.passwords.hash(validatePasswordInput(password));
    return this.prisma.$transaction(async (tx) => {
      const userId = await new TokenService(tx).consume(rawToken, purpose);
      if (!userId) return null;
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      return { userId };
    });
  }
}
