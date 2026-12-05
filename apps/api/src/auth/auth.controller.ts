import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AccountService } from './account.service';
import { OriginGuard } from './origin.guard';
import { validateRegisterCustomerDto } from './register-customer.dto';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  SessionService,
  parseCookieHeader,
} from './session.service';
import { AuthUser, SessionAuthGuard } from './session-auth.guard';
import { RbacService } from '../rbac/rbac.service';

type RegisterAcceptedResponse = {
  message: string;
};

interface RequestLike {
  headers: { cookie?: string };
  user?: AuthUser;
}

interface ResponseLike {
  setHeader(name: string, value: string): void;
}

const REGISTER_ACCEPTED_MESSAGE =
  'Your request has been received. If further action is available, instructions will be sent to the provided email address.';

const REGISTER_ACCEPTED_RESPONSE: RegisterAcceptedResponse = {
  message: REGISTER_ACCEPTED_MESSAGE,
};

const SESSION_MAX_AGE_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

function buildSessionCookie(rawToken: string): string {
  const parts = [`${SESSION_COOKIE}=${rawToken}`, 'HttpOnly', 'SameSite=Lax', 'Path=/'];
  // Secure only in production so local HTTP development still works.
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  parts.push(`Max-Age=${SESSION_MAX_AGE_SECONDS}`);
  return parts.join('; ');
}

function buildClearedSessionCookie(): string {
  const parts = [`${SESSION_COOKIE}=`, 'HttpOnly', 'SameSite=Lax', 'Path=/'];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  parts.push('Max-Age=0');
  return parts.join('; ');
}

function isPrismaUniqueConstraint(error: unknown): error is { code: 'P2002'; meta?: unknown } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function isEmailUniqueConstraint(error: { meta?: unknown }): boolean {
  const meta = error.meta;
  if (typeof meta !== 'object' || meta === null) return false;
  const target = (meta as { target?: unknown }).target;
  if (Array.isArray(target)) {
    return target.includes('email');
  }
  if (typeof target === 'string') {
    return target.includes('email');
  }
  return false;
}

function isDeliverySendFailure(error: unknown): boolean {
  return error instanceof Error && error.message === 'EMAIL_DELIVERY_FAILED';
}

function emitOperationalSignal(code: string): void {
  // Sanitized operational signal only: stable code, no email/token/password/hash/body.
  console.error(JSON.stringify({ signal: 'auth.register.operational', code }));
}

/**
 * Auth HTTP endpoints. Registration (B3-INC-03) plus the MVP H1 session flow
 * (verify-email, login, logout, me) authorized by WF-18/WF-19.
 */
@Controller('auth')
@UseGuards(OriginGuard)
export class AuthController {
  constructor(
    private readonly accountService: AccountService,
    private readonly sessionService: SessionService,
    private readonly rbacService: RbacService,
  ) {}

  @Post('register')
  @HttpCode(202)
  async register(@Body() body: unknown): Promise<RegisterAcceptedResponse> {
    const parsed = validateRegisterCustomerDto(body);
    if (!parsed.ok) {
      throw new BadRequestException({
        code: 'INVALID_REQUEST',
        message: 'Registration request is invalid.',
      });
    }

    try {
      await this.accountService.registerCustomer(parsed.value);
      return REGISTER_ACCEPTED_RESPONSE;
    } catch (error) {
      if (isPrismaUniqueConstraint(error) && isEmailUniqueConstraint(error)) {
        // Owner decision (2026-12-06): duplicate-email registration returns the
        // same externally observable response as a newly accepted registration.
        return REGISTER_ACCEPTED_RESPONSE;
      }
      if (isDeliverySendFailure(error)) {
        // SMTP send failed after account creation for a new email. Returning 5xx
        // would create an account-existence oracle vs duplicate-email 202. Keep the
        // same external response, but preserve sanitized operational visibility.
        // The generic response does not claim delivery succeeded.
        emitOperationalSignal('REGISTER_DELIVERY_FAILED');
        return REGISTER_ACCEPTED_RESPONSE;
      }
      // TOKEN_DELIVERY_NOT_CONFIGURED is fail-closed before user creation/uniqueness
      // side effects and applies uniformly to requests (not an oracle). Do not map it
      // to a misleading accepted response. Do not swallow unrelated errors.
      throw error;
    }
  }

  @Post('verify-email')
  @HttpCode(200)
  async verifyEmail(@Body() body: unknown): Promise<{ verified: true }> {
    if (
      !isPlainObject(body) ||
      !hasOnlyKeys(body, ['token']) ||
      typeof body.token !== 'string' ||
      body.token.trim().length === 0
    ) {
      throw invalidRequest('Verification request is invalid.');
    }

    const result = await this.accountService.verifyEmail(body.token);
    if (!result) {
      throw new BadRequestException({
        code: 'INVALID_TOKEN',
        message: 'Verification token is invalid, expired, or already used.',
      });
    }
    return { verified: true };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: ResponseLike,
  ): Promise<{ user: AuthUser }> {
    if (
      !isPlainObject(body) ||
      !hasOnlyKeys(body, ['email', 'password']) ||
      typeof body.email !== 'string' ||
      typeof body.password !== 'string'
    ) {
      throw invalidRequest('Login request is invalid.');
    }

    const user = await this.accountService.authenticate(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const { rawToken } = await this.sessionService.issue(user.id);
    response.setHeader('Set-Cookie', buildSessionCookie(rawToken));
    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        accountStatus: user.accountStatus,
      },
    };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: RequestLike,
    @Res({ passthrough: true }) response: ResponseLike,
  ): Promise<void> {
    const rawToken = parseCookieHeader(request.headers.cookie)[SESSION_COOKIE];
    if (rawToken) await this.sessionService.revoke(rawToken);
    response.setHeader('Set-Cookie', buildClearedSessionCookie());
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  async me(@Req() request: RequestLike): Promise<{
    id: string;
    fullName: string;
    email: string;
    accountStatus: string;
    permissions: string[];
  }> {
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required.',
      });
    }
    const permissions = [...(await this.rbacService.getEffectivePermissions(user.id))].sort();
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      accountStatus: user.accountStatus,
      permissions,
    };
  }
}
