import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
} from '@nestjs/common';
import { AccountService } from './account.service';
import { validateRegisterCustomerDto } from './register-customer.dto';

type RegisterAcceptedResponse = {
  message: string;
};

const REGISTER_ACCEPTED_MESSAGE =
  'Your request has been received. If further action is available, instructions will be sent to the provided email address.';

const REGISTER_ACCEPTED_RESPONSE: RegisterAcceptedResponse = {
  message: REGISTER_ACCEPTED_MESSAGE,
};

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
 * Auth HTTP scaffold + Customer registration endpoint (B3-INC-03).
 * No other account, verification, password, invitation, login, or session endpoints
 * are exposed in this increment.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly accountService: AccountService) {}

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
}
