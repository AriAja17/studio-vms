// A2a account services. Library/service layer only: no controllers or
// public HTTP routes in this increment. No email adapter, session, OTP,
// invitation, or account lifecycle status changes.
import { PrismaClient } from '@prisma/client';
import { PasswordService } from './password.service';
import { TokenPurpose, TokenService } from './token.service';

export interface CustomerRegistrationInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface AssistedCustomerInput {
  fullName: string;
  email: string;
  phone?: string;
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

export class AccountService {
  private readonly passwords: PasswordService;
  private readonly tokens: TokenService;

  constructor(private readonly prisma: PrismaClient, passwords?: PasswordService) {
    this.passwords = passwords ?? new PasswordService();
    this.tokens = new TokenService(prisma);
  }

  async registerCustomer(
    input: CustomerRegistrationInput,
  ): Promise<{ userId: string; verificationToken: string }> {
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
    // Raw token is internal-only: the future delivery adapter/test consumes it.
    return { userId: user.id, verificationToken: verification.rawToken };
  }

  // Service only. No HTTP route: Staff/Manager endpoint waits for A3 guards.
  async findOrCreateAssistedCustomer(input: AssistedCustomerInput): Promise<{
    userId: string;
    created: boolean;
    accountStatus: string;
    tokens: { verification: string; passwordSetup: string } | null;
  }> {
    const email = normalizeEmail(input.email);
    const fullName = requireText(input.fullName, 'FULL_NAME');
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      return {
        userId: existing.id,
        created: false,
        accountStatus: existing.accountStatus,
        tokens: null,
      };
    }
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
          tokens: null,
        };
      }
      throw error;
    }
    const verification = await this.tokens.issue('VERIFY_EMAIL', user.id);
    const setup = await this.tokens.issue('SET_PASSWORD', user.id);
    return {
      userId: user.id,
      created: true,
      accountStatus: user.accountStatus,
      tokens: {
        verification: verification.rawToken,
        passwordSetup: setup.rawToken,
      },
    };
  }

  // Successful verification sets email_verified_at only. No new account status.
  async verifyEmail(
    rawToken: string,
  ): Promise<{ userId: string; emailVerifiedAt: Date } | null> {
    return this.prisma.$transaction(async (tx) => {
      const userId = await new TokenService(tx).consume(rawToken, 'VERIFY_EMAIL');
      if (!userId) return null;
      const user = await tx.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
        select: { id: true, emailVerifiedAt: true },
      });
      if (!user.emailVerifiedAt) return null;
      return { userId: user.id, emailVerifiedAt: user.emailVerifiedAt };
    });
  }

  async setupPassword(rawToken: string, password: string): Promise<{ userId: string } | null> {
    return this.setPasswordWithPurpose(rawToken, password, 'SET_PASSWORD');
  }

  async resetPassword(rawToken: string, password: string): Promise<{ userId: string } | null> {
    return this.setPasswordWithPurpose(rawToken, password, 'RESET_PASSWORD');
  }

  // Enumeration-safe: the same accepted result whether or not the account exists.
  async requestPasswordReset(email: string): Promise<{ accepted: true; resetToken?: string }> {
    const normalized = normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) return { accepted: true };
    const reset = await this.tokens.issue('RESET_PASSWORD', user.id);
    return { accepted: true, resetToken: reset.rawToken };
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
