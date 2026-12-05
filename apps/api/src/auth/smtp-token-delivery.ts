import nodemailer from 'nodemailer';
import type { TokenDeliveryMessage, TokenDeliveryPort } from './token-delivery';

export const EMAIL_DELIVERY_FAILED = 'EMAIL_DELIVERY_FAILED' as const;
export const EMAIL_DELIVERY_CONFIG_INVALID = 'EMAIL_DELIVERY_CONFIG_INVALID' as const;

export interface SmtpTokenDeliveryConfig {
  host: string;
  port: number;
  secure: boolean;
  from: string;
  user?: string;
  pass?: string;
  /** Max total attempts including the first. Default 3 (bounded). */
  maxAttempts?: number;
  /** Base backoff ms for transient retries. Default 100ms (short/bounded). */
  backoffMs?: number;
}

type SmtpSendResult = {
  accepted?: Array<string | { address?: string }>;
  rejected?: Array<string | { address?: string }>;
  response?: string;
};

type SmtpErrorLike = Error & {
  code?: string;
  responseCode?: number;
  command?: string;
};

const MAX_ATTEMPTS_DEFAULT = 3;
const BACKOFF_MS_DEFAULT = 100;

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePort(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 65535) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isInteger(n) && n > 0 && n <= 65535) return n;
  }
  return null;
}

function parseSecure(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === '1' || v === 'yes') return true;
    if (v === 'false' || v === '0' || v === 'no' || v === '') return false;
  }
  return null;
}

function isValidEmailAddress(value: string): boolean {
  // Minimal validation: local@domain with no spaces. Not a full RFC parser.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function senderLooksValid(from: string): boolean {
  // Accept "Name <email@host>" or plain email.
  const angle = from.match(/<([^>]+)>/);
  const addr = angle ? angle[1].trim() : from.trim();
  return isValidEmailAddress(addr);
}

export function loadSmtpConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): SmtpTokenDeliveryConfig {
  const host = asNonEmptyString(env.SMTP_HOST) ?? '127.0.0.1';
  const port = parsePort(env.SMTP_PORT ?? '1025');
  const rawSecure = env.SMTP_SECURE;
  const secure =
    rawSecure === undefined || String(rawSecure).trim() === ''
      ? false
      : parseSecure(rawSecure);
  const from = asNonEmptyString(env.SMTP_FROM) ?? 'VMS <no-reply@vms.local>';
  const user = asNonEmptyString(env.SMTP_USER) ?? undefined;
  const pass = asNonEmptyString(env.SMTP_PASS) ?? undefined;

  // Fail closed: invalid SMTP_SECURE must not be coerced to false.
  if (secure === null) {
    throw new Error(EMAIL_DELIVERY_CONFIG_INVALID);
  }

  const config: SmtpTokenDeliveryConfig = {
    host,
    port: port ?? -1,
    secure,
    from,
    user,
    pass,
  };
  validateSmtpConfig(config);
  return { ...config, port: port as number, secure };
}

export function validateSmtpConfig(config: SmtpTokenDeliveryConfig): void {
  const host = asNonEmptyString(config.host);
  const port = parsePort(config.port);
  const secure = typeof config.secure === 'boolean' ? config.secure : null;
  const from = asNonEmptyString(config.from);
  const user = asNonEmptyString(config.user ?? null);
  const pass = asNonEmptyString(config.pass ?? null);
  const maxAttempts = config.maxAttempts ?? MAX_ATTEMPTS_DEFAULT;
  const backoffMs = config.backoffMs ?? BACKOFF_MS_DEFAULT;

  if (!host || port === null || secure === null || !from || !senderLooksValid(from)) {
    throw new Error(EMAIL_DELIVERY_CONFIG_INVALID);
  }
  // Auth is optional, but if one is provided both must be provided.
  if ((user && !pass) || (!user && pass)) {
    throw new Error(EMAIL_DELIVERY_CONFIG_INVALID);
  }
  // Hard maximum: 3 total attempts including the first (no silent clamp).
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3) {
    throw new Error(EMAIL_DELIVERY_CONFIG_INVALID);
  }
  if (!Number.isInteger(backoffMs) || backoffMs < 0 || backoffMs > 5000) {
    throw new Error(EMAIL_DELIVERY_CONFIG_INVALID);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientSmtpError(error: unknown): boolean {
  const e = error as SmtpErrorLike | null | undefined;
  const code = typeof e?.code === 'string' ? e.code : '';
  const responseCode = typeof e?.responseCode === 'number' ? e.responseCode : undefined;

  // Permanent recipient/server rejections (5xx) are not retried.
  if (typeof responseCode === 'number' && responseCode >= 500) return false;
  // Temporary SMTP failures (4xx) are retryable when bounded.
  if (typeof responseCode === 'number' && responseCode >= 400 && responseCode < 500) return true;

  // Network/connection failures without SMTP response code are retryable.
  const transientCodes = new Set([
    'ECONNECTION',
    'ECONNREFUSED',
    'ECONNRESET',
    'EHOSTUNREACH',
    'ETIMEDOUT',
    'ESOCKET',
    'EAI_AGAIN',
    'ENOTFOUND',
    'EDNS',
  ]);
  if (transientCodes.has(code)) return true;

  // Nodemailer may use message-only connection errors without code/responseCode.
  if (!responseCode && e instanceof Error) {
    const msg = e.message.toLowerCase();
    if (msg.includes('connect') || msg.includes('timeout') || msg.includes('socket') || msg.includes('greeting')) {
      return true;
    }
  }
  return false;
}

function normalizeAddress(value: string | { address?: string }): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed || null;
  }
  const addr = typeof value?.address === 'string' ? value.address.trim().toLowerCase() : '';
  return addr || null;
}

function acceptedIncludesRecipient(result: SmtpSendResult, recipient: string): boolean {
  const expected = recipient.trim().toLowerCase();
  const accepted = Array.isArray(result.accepted) ? result.accepted : [];
  return accepted.map(normalizeAddress).filter(Boolean).includes(expected);
}

function subjectFor(purpose: TokenDeliveryMessage['purpose']): string {
  switch (purpose) {
    case 'VERIFY_EMAIL':
      return 'Verify your VMS email';
    case 'SET_PASSWORD':
      return 'Set your VMS password';
    case 'RESET_PASSWORD':
      return 'Reset your VMS password';
  }
}

function actionInstructionFor(purpose: TokenDeliveryMessage['purpose']): string {
  switch (purpose) {
    case 'VERIFY_EMAIL':
      return 'Use this one-time verification code to verify your email address.';
    case 'SET_PASSWORD':
      return 'Use this one-time password setup code to set your password.';
    case 'RESET_PASSWORD':
      return 'Use this one-time password reset code to reset your password.';
  }
}

// No approved email action-link/endpoint contract exists yet for A2-B2.
// Candidate API routes exist in the API spec, but the email link contract is
// not approved. Send the one-time token as a clearly identified code.
export function buildTokenEmailContent(message: TokenDeliveryMessage): {
  subject: string;
  text: string;
} {
  const subject = subjectFor(message.purpose);
  const expiresIso = message.expiresAt.toISOString();
  const text = [
    'VMS account security notice',
    '',
    actionInstructionFor(message.purpose),
    '',
    `Purpose: ${message.purpose}`,
    `One-time code: ${message.rawToken}`,
    `Expires at (UTC): ${expiresIso}`,
    'This code expires in 24 hours and can be used only once.',
    '',
    'If you did not request this, you can ignore this message.',
  ].join('\n');
  return { subject, text };
}

export function createSmtpTransport(config: SmtpTokenDeliveryConfig) {
  const auth = config.user && config.pass ? { user: config.user, pass: config.pass } : undefined;
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth,
    // Never log SMTP traffic/message bodies; sensitive tokens may be present.
    logger: false,
    debug: false,
  });
}

export class SmtpTokenDelivery implements TokenDeliveryPort {
  readonly configured = true as const;
  private readonly config: SmtpTokenDeliveryConfig;
  private readonly transport: ReturnType<typeof createSmtpTransport>;

  constructor(config: SmtpTokenDeliveryConfig, transport?: ReturnType<typeof createSmtpTransport>) {
    validateSmtpConfig(config);
    this.config = {
      ...config,
      host: config.host.trim(),
      from: config.from.trim(),
      user: asNonEmptyString(config.user ?? null) ?? undefined,
      pass: asNonEmptyString(config.pass ?? null) ?? undefined,
      maxAttempts: config.maxAttempts ?? MAX_ATTEMPTS_DEFAULT,
      backoffMs: config.backoffMs ?? BACKOFF_MS_DEFAULT,
    };
    this.transport = transport ?? createSmtpTransport(this.config);
  }

  // Delivery semantics (minimal): success only when SMTP accepts the intended
  // recipient. On transient/uncertain failures (e.g. connection drop after
  // accept) the caller receives EMAIL_DELIVERY_FAILED; a duplicate delivery is
  // possible if the server accepted before the uncertain failure. No durable
  // outbox/background retry worker exists in this increment.

  async deliver(message: TokenDeliveryMessage): Promise<void> {
    const recipient = asNonEmptyString(message.email);
    if (!recipient || !isValidEmailAddress(recipient)) {
      throw new Error(EMAIL_DELIVERY_FAILED);
    }

    const content = buildTokenEmailContent(message);
    const maxAttempts = this.config.maxAttempts ?? MAX_ATTEMPTS_DEFAULT;
    const backoffMs = this.config.backoffMs ?? BACKOFF_MS_DEFAULT;

    let lastTransient = false;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = (await this.transport.sendMail({
          from: this.config.from,
          to: recipient,
          subject: content.subject,
          text: content.text,
        })) as SmtpSendResult;

        if (!acceptedIncludesRecipient(result, recipient)) {
          // SMTP did not confirm the intended recipient was accepted.
          throw new Error(EMAIL_DELIVERY_FAILED);
        }
        return;
      } catch (error) {
        const transient = isTransientSmtpError(error);
        lastTransient = transient;
        const hasNextAttempt = attempt < maxAttempts;
        if (transient && hasNextAttempt) {
          await sleep(backoffMs * attempt);
          continue;
        }
        // Permanent failure, or transient failure exhausted. Do not leak details.
        throw new Error(EMAIL_DELIVERY_FAILED);
      }
    }

    // Defensive: loop should always return or throw.
    if (lastTransient) {
      throw new Error(EMAIL_DELIVERY_FAILED);
    }
    throw new Error(EMAIL_DELIVERY_FAILED);
  }
}
