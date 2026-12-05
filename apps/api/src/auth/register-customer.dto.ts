export interface RegisterCustomerDto {
  fullName: string;
  email: string;
  password: string;
  phone: string;
}

export type RegisterCustomerValidationCode =
  | 'INVALID_REQUEST_BODY'
  | 'INVALID_FULL_NAME'
  | 'INVALID_EMAIL'
  | 'INVALID_PASSWORD'
  | 'INVALID_PHONE';

export type RegisterCustomerValidationResult =
  | { ok: true; value: RegisterCustomerDto }
  | { ok: false; code: RegisterCustomerValidationCode };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyAllowedKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function validateRegisterCustomerDto(
  input: unknown,
): RegisterCustomerValidationResult {
  if (!isPlainObject(input)) return { ok: false, code: 'INVALID_REQUEST_BODY' };

  const allowed = ['fullName', 'email', 'password', 'phone'] as const;
  if (!hasOnlyAllowedKeys(input, allowed)) {
    return { ok: false, code: 'INVALID_REQUEST_BODY' };
  }

  const { fullName, email, password, phone } = input;

  if (typeof fullName !== 'string' || fullName.trim().length === 0) {
    return { ok: false, code: 'INVALID_FULL_NAME' };
  }
  if (typeof email !== 'string' || email.trim().length === 0 || !email.includes('@')) {
    return { ok: false, code: 'INVALID_EMAIL' };
  }
  if (typeof password !== 'string' || password.trim().length === 0 || password.length > 1024) {
    // No new password policy. Bounds mirror existing AccountService input guard.
    return { ok: false, code: 'INVALID_PASSWORD' };
  }
  if (typeof phone !== 'string' || phone.trim().length === 0) {
    return { ok: false, code: 'INVALID_PHONE' };
  }

  return {
    ok: true,
    value: {
      fullName,
      email,
      password,
      phone,
    },
  };
}
