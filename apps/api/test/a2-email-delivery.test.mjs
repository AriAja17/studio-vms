// A2-B2 email delivery integration tests.
// Mailpit-dependent tests require a running Mailpit instance (SMTP 1025, API 8025).
// Failure-handling tests use local Node TCP servers (no Mailpit needed).
// Run after `npm run build`: node --test apps/api/test/a2-email-delivery.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const { SmtpTokenDelivery, EMAIL_DELIVERY_FAILED, EMAIL_DELIVERY_CONFIG_INVALID, buildTokenEmailContent, loadSmtpConfigFromEnv } = require('../dist/auth/smtp-token-delivery.js');
const { NoopTokenDelivery, UnconfiguredTokenDelivery, TOKEN_DELIVERY_NOT_CONFIGURED, assertTokenDeliveryConfigured } = require('../dist/auth/token-delivery.js');
const { AccountService } = require('../dist/auth/account.service.js');

const MAILPIT_SMTP = { host: '127.0.0.1', port: 1025, secure: false, from: 'VMS Test <no-reply@vms.local>' };
const MAILPIT_API = 'http://127.0.0.1:8025';

async function mailpitAvailable() {
  try {
    const res = await fetch(`${MAILPIT_API}/api/v1/messages?limit=1`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function clearMailpit() {
  const res = await fetch(`${MAILPIT_API}/api/v1/messages`, { method: 'DELETE' });
  assert.equal(res.ok, true, 'Mailpit clear messages must succeed');
}

async function listMailpitMessages() {
  const res = await fetch(`${MAILPIT_API}/api/v1/messages`);
  assert.equal(res.ok, true);
  return res.json();
}

async function getMailpitMessage(id) {
  const res = await fetch(`${MAILPIT_API}/api/v1/message/${id}`);
  assert.equal(res.ok, true);
  return res.json();
}

async function waitForMailpitMessage(predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const data = await listMailpitMessages();
    const found = (data.messages || []).find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('MAILPIT_MESSAGE_NOT_RECEIVED');
}

function captureConsole() {
  const logs = [];
  const originals = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  for (const name of Object.keys(originals)) {
    console[name] = (...args) => logs.push(args.map((v) => String(v)).join(' '));
  }
  return {
    logs,
    restore() { Object.assign(console, originals); },
  };
}

function startFakeSmtpServer(behavior) {
  // Minimal SMTP stub for failure/retry tests. No real mail delivery.
  const sockets = new Set();
  const state = { connections: 0, mailFrom: 0, rcptTo: 0, data: 0 };
  const server = net.createServer((socket) => {
    sockets.add(socket);
    state.connections += 1;
    socket.setEncoding('utf8');
    let buffer = '';
    let inData = false;
    socket.write('220 localhost ESMTP test\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk;
      while (true) {
        if (inData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) return;
          buffer = buffer.slice(end + 5);
          inData = false;
          state.data += 1;
          const response = typeof behavior.onData === 'function' ? behavior.onData(state) : '250 OK queued\r\n';
          socket.write(response);
          continue;
        }
        const idx = buffer.indexOf('\r\n');
        if (idx === -1) return;
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const cmd = line.toUpperCase();
        if (cmd.startsWith('EHLO') || cmd.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 SIZE 1048576\r\n');
        } else if (cmd.startsWith('MAIL FROM:')) {
          state.mailFrom += 1;
          socket.write('250 OK\r\n');
        } else if (cmd.startsWith('RCPT TO:')) {
          state.rcptTo += 1;
          const response = typeof behavior.onRcpt === 'function' ? behavior.onRcpt(state, line) : '250 Accepted\r\n';
          socket.write(response);
        } else if (cmd.startsWith('DATA')) {
          inData = true;
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (cmd.startsWith('QUIT')) {
          socket.write('221 Bye\r\n');
          socket.end();
        } else if (cmd.startsWith('RSET') || cmd.startsWith('NOOP')) {
          socket.write('250 OK\r\n');
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
    socket.on('error', () => {});
  });
  return {
    state,
    async start() {
      await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise));
      const addr = server.address();
      return { host: '127.0.0.1', port: addr.port };
    },
    async stop() {
      for (const s of sockets) { try { s.destroy(); } catch {} }
      await new Promise((resolvePromise) => server.close(() => resolvePromise()));
    },
  };
}

const hasMailpit = await mailpitAvailable();

if (!hasMailpit) {
  test('A2-B2 Mailpit integration BLOCKED (Mailpit not reachable)', () => {
    throw new Error(
      'BLOCKED: Mailpit API not reachable at http://127.0.0.1:8025. ' +
      'Start Mailpit (docker compose -f docker-compose.mailpit.yml up -d) then rerun. ' +
      'Integration tests must not be counted as PASS when Mailpit is unavailable.',
    );
  });
} else {
  before(async () => {
    await clearMailpit();
  });

  after(async () => {
    // leave Mailpit running; only clear test messages
    try { await clearMailpit(); } catch {}
  });

  test('A2-B2-01 verification email delivered with correct recipient/subject/token', async () => {
    await clearMailpit();
    const delivery = new SmtpTokenDelivery(MAILPIT_SMTP);
    const token = 'verify-token-raw-001';
    const cap = captureConsole();
    try {
      await delivery.deliver({
        purpose: 'VERIFY_EMAIL',
        userId: 'user-verify-1',
        email: 'verify-recipient@example.test',
        rawToken: token,
        expiresAt: new Date('2026-12-07T00:00:00.000Z'),
      });
    } finally {
      cap.restore();
    }
    const summary = await waitForMailpitMessage((m) => (m.To || []).some((t) => t.Address === 'verify-recipient@example.test'));
    const msg = await getMailpitMessage(summary.ID);
    assert.equal(msg.Subject, 'Verify your VMS email');
    assert.deepEqual(msg.To.map((t) => t.Address), ['verify-recipient@example.test']);
    assert.equal(msg.Text.includes(token), true);
    assert.equal(msg.Text.includes('Purpose: VERIFY_EMAIL'), true);
    assert.equal(msg.Text.includes('Expires at (UTC): 2026-12-07T00:00:00.000Z'), true);
    assert.equal(msg.Text.includes('one-time verification code'), true);
    assert.equal(cap.logs.join('\n').includes(token), false, 'raw token must not appear in logs');
    console.log('A2-B2-01 PASS verify_email delivered=true token_present=true no_log_leak=true');
  });

  test('A2-B2-02 password setup email delivered with correct recipient/subject/token', async () => {
    await clearMailpit();
    const delivery = new SmtpTokenDelivery(MAILPIT_SMTP);
    const token = 'setup-token-raw-002';
    await delivery.deliver({
      purpose: 'SET_PASSWORD',
      userId: 'user-setup-1',
      email: 'setup-recipient@example.test',
      rawToken: token,
      expiresAt: new Date('2026-12-07T01:00:00.000Z'),
    });
    const summary = await waitForMailpitMessage((m) => (m.To || []).some((t) => t.Address === 'setup-recipient@example.test'));
    const msg = await getMailpitMessage(summary.ID);
    assert.equal(msg.Subject, 'Set your VMS password');
    assert.deepEqual(msg.To.map((t) => t.Address), ['setup-recipient@example.test']);
    assert.equal(msg.Text.includes(token), true);
    assert.equal(msg.Text.includes('Purpose: SET_PASSWORD'), true);
    assert.equal(msg.Text.includes('one-time password setup code'), true);
    console.log('A2-B2-02 PASS set_password delivered=true token_present=true');
  });

  test('A2-B2-03 password reset email delivered with correct recipient/subject/token', async () => {
    await clearMailpit();
    const delivery = new SmtpTokenDelivery(MAILPIT_SMTP);
    const token = 'reset-token-raw-003';
    await delivery.deliver({
      purpose: 'RESET_PASSWORD',
      userId: 'user-reset-1',
      email: 'reset-recipient@example.test',
      rawToken: token,
      expiresAt: new Date('2026-12-07T02:00:00.000Z'),
    });
    const summary = await waitForMailpitMessage((m) => (m.To || []).some((t) => t.Address === 'reset-recipient@example.test'));
    const msg = await getMailpitMessage(summary.ID);
    assert.equal(msg.Subject, 'Reset your VMS password');
    assert.deepEqual(msg.To.map((t) => t.Address), ['reset-recipient@example.test']);
    assert.equal(msg.Text.includes(token), true);
    assert.equal(msg.Text.includes('Purpose: RESET_PASSWORD'), true);
    assert.equal(msg.Text.includes('one-time password reset code'), true);
    console.log('A2-B2-03 PASS reset_password delivered=true token_present=true');
  });

  test('A2-B2-04 operation results/logs contain no raw token (AccountService + SMTP delivery)', async () => {
    await clearMailpit();
    // Use a real Prisma? No - this test file avoids DB dependency by testing adapter directly.
    // Raw-token absence from delivery adapter logs is asserted in A2-B2-01.
    // Safe result shape is preserved by A2 tests; here we assert the adapter does not log tokens.
    const delivery = new SmtpTokenDelivery(MAILPIT_SMTP);
    const rawToken = 'raw-secret-token-no-log';
    const cap = captureConsole();
    try {
      await delivery.deliver({
        purpose: 'VERIFY_EMAIL',
        userId: 'user-log-1',
        email: 'nolog@example.test',
        rawToken,
        expiresAt: new Date('2026-12-07T00:00:00.000Z'),
      });
    } finally {
      cap.restore();
    }
    const allLogs = cap.logs.join('\n');
    assert.equal(allLogs.includes(rawToken), false);
    // Also ensure no credential leakage in logs
    assert.equal(allLogs.toLowerCase().includes('smtp_pass'), false);
    console.log('A2-B2-04 PASS adapter_logs_no_raw_token=true');
  });
}

// --- Non-Mailpit tests (always run) ---

test('A2-B2-05 SMTP connection failure is handled without false delivery success', async () => {
  const delivery = new SmtpTokenDelivery({
    host: '127.0.0.1',
    port: 1, // closed port
    secure: false,
    from: 'VMS Test <no-reply@vms.local>',
    maxAttempts: 2,
    backoffMs: 10,
  });
  await assert.rejects(
    () => delivery.deliver({
      purpose: 'VERIFY_EMAIL',
      userId: 'u1',
      email: 'fail@example.test',
      rawToken: 'secret',
      expiresAt: new Date(Date.now() + 3600000),
    }),
    (e) => e instanceof Error && e.message === EMAIL_DELIVERY_FAILED,
  );
  console.log('A2-B2-05 PASS connection_failure_reports_delivery_failed=true');
});

test('A2-B2-06 transient failure retry is bounded to three attempts', async () => {
  const server = startFakeSmtpServer({
    onRcpt(state) {
      // 451 temporary failure for every attempt
      return '451 Temporary local problem\r\n';
    },
  });
  const addr = await server.start();
  try {
    const delivery = new SmtpTokenDelivery({
      host: addr.host,
      port: addr.port,
      secure: false,
      from: 'VMS Test <no-reply@vms.local>',
      maxAttempts: 3,
      backoffMs: 10,
    });
    await assert.rejects(
      () => delivery.deliver({
        purpose: 'RESET_PASSWORD',
        userId: 'u2',
        email: 'transient@example.test',
        rawToken: 'secret-transient',
        expiresAt: new Date(Date.now() + 3600000),
      }),
      (e) => e instanceof Error && e.message === EMAIL_DELIVERY_FAILED,
    );
    // 3 attempts => 3 RCPT TO commands (one per attempt)
    assert.equal(server.state.rcptTo, 3, 'must retry transient failure exactly up to maxAttempts');
  } finally {
    await server.stop();
  }
  console.log('A2-B2-06 PASS transient_retry_bounded_to_3=true');
});

test('A2-B2-07 permanent SMTP recipient rejection is not retried indefinitely', async () => {
  const server = startFakeSmtpServer({
    onRcpt() {
      return '550 User unknown\r\n';
    },
  });
  const addr = await server.start();
  try {
    const delivery = new SmtpTokenDelivery({
      host: addr.host,
      port: addr.port,
      secure: false,
      from: 'VMS Test <no-reply@vms.local>',
      maxAttempts: 3,
      backoffMs: 10,
    });
    await assert.rejects(
      () => delivery.deliver({
        purpose: 'SET_PASSWORD',
        userId: 'u3',
        email: 'permanent@example.test',
        rawToken: 'secret-perm',
        expiresAt: new Date(Date.now() + 3600000),
      }),
      (e) => e instanceof Error && e.message === EMAIL_DELIVERY_FAILED,
    );
    assert.equal(server.state.rcptTo, 1, 'permanent 5xx must not be retried');
  } finally {
    await server.stop();
  }
  console.log('A2-B2-07 PASS permanent_rejection_not_retried=true');
});

test('A2-B2-08 explicit Noop remains opt-in only and missing delivery fails closed', async () => {
  const noop = new NoopTokenDelivery();
  assert.equal(noop.configured, true);
  // Noop is explicit opt-in object; constructor accepts it when passed explicitly.
  // (Existing A2-09 also proves this.)
  // Missing delivery remains fail-closed.
  assert.throws(() => new AccountService({}, undefined, undefined), (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED);
  assert.throws(() => new AccountService({}, undefined, new UnconfiguredTokenDelivery()), (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED);
  assert.throws(() => assertTokenDeliveryConfigured(undefined), (e) => e instanceof Error && e.message === TOKEN_DELIVERY_NOT_CONFIGURED);
  console.log('A2-B2-08 PASS noop_explicit_opt_in=true missing_delivery_fail_closed=true');
});

test('A2-B2-09 SMTP config validation fails closed (no silent fallback)', async () => {
  assert.throws(() => new SmtpTokenDelivery({ host: '', port: 1025, secure: false, from: 'a@b.test' }), (e) => e.message === EMAIL_DELIVERY_CONFIG_INVALID);
  assert.throws(() => new SmtpTokenDelivery({ host: '127.0.0.1', port: 0, secure: false, from: 'a@b.test' }), (e) => e.message === EMAIL_DELIVERY_CONFIG_INVALID);
  assert.throws(() => new SmtpTokenDelivery({ host: '127.0.0.1', port: 1025, secure: false, from: 'not-an-email' }), (e) => e.message === EMAIL_DELIVERY_CONFIG_INVALID);
  assert.throws(() => new SmtpTokenDelivery({ host: '127.0.0.1', port: 1025, secure: false, from: 'a@b.test', user: 'u' }), (e) => e.message === EMAIL_DELIVERY_CONFIG_INVALID);
  // env defaults are sensible for Mailpit local dev
  const cfg = loadSmtpConfigFromEnv({});
  assert.deepEqual({ host: cfg.host, port: cfg.port, secure: cfg.secure, from: cfg.from }, { host: '127.0.0.1', port: 1025, secure: false, from: 'VMS <no-reply@vms.local>' });
  console.log('A2-B2-09 PASS config_validation_fail_closed=true mailpit_defaults=true');
});

test('A2-B2-10 email content contains token as code (no fabricated URL) and expiry info', async () => {
  const content = buildTokenEmailContent({
    purpose: 'VERIFY_EMAIL',
    userId: 'u',
    email: 'x@example.test',
    rawToken: 'RAW123',
    expiresAt: new Date('2026-12-07T00:00:00.000Z'),
  });
  assert.equal(content.subject, 'Verify your VMS email');
  assert.equal(content.text.includes('One-time code: RAW123'), true);
  assert.equal(content.text.includes('Expires at (UTC): 2026-12-07T00:00:00.000Z'), true);
  assert.equal(content.text.includes('24 hours'), true);
  assert.equal(content.text.includes('http://'), false);
  assert.equal(content.text.includes('https://'), false);
  console.log('A2-B2-10 PASS token_as_code=true no_fabricated_url=true expiry_present=true');
});

test('A2-B2-11 maxAttempts hard maximum is 3 (no silent clamp)', async () => {
  // valid: 1..3
  for (const maxAttempts of [1, 2, 3]) {
    const delivery = new SmtpTokenDelivery({
      host: '127.0.0.1', port: 1025, secure: false, from: 'VMS <no-reply@vms.local>', maxAttempts,
    });
    assert.equal(delivery.configured, true);
  }
  // invalid: > 3 or < 1 or non-integer
  for (const maxAttempts of [4, 10, 0, -1, 1.5]) {
    assert.throws(
      () => new SmtpTokenDelivery({ host: '127.0.0.1', port: 1025, secure: false, from: 'a@b.test', maxAttempts }),
      (e) => e instanceof Error && e.message === EMAIL_DELIVERY_CONFIG_INVALID,
    );
  }
  console.log('A2-B2-11 PASS max_attempts_hard_max_3=true no_silent_clamp=true');
});

test('A2-B2-12 SMTP_SECURE env parsing is strict and fail-closed', async () => {
  // valid values
  const valid = [
    ['true', true], ['false', false], ['1', true], ['0', false], ['yes', true], ['no', false],
    ['TRUE', true], ['False', false], [' YES ', true], [' No ', false],
  ];
  for (const [raw, expected] of valid) {
    const cfg = loadSmtpConfigFromEnv({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025', SMTP_SECURE: raw, SMTP_FROM: 'a@b.test' });
    assert.equal(cfg.secure, expected, `SMTP_SECURE=${raw}`);
  }
  // unset/empty => default false
  assert.equal(loadSmtpConfigFromEnv({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025', SMTP_FROM: 'a@b.test' }).secure, false);
  assert.equal(loadSmtpConfigFromEnv({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025', SMTP_SECURE: '', SMTP_FROM: 'a@b.test' }).secure, false);

  // invalid non-empty values must fail closed (no coercion to false)
  for (const bad of ['maybe', '2', 'TRUEE', 'y', 'n', 'on', 'off', 'null', 'undefined']) {
    assert.throws(
      () => loadSmtpConfigFromEnv({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025', SMTP_SECURE: bad, SMTP_FROM: 'a@b.test' }),
      (e) => e instanceof Error && e.message === EMAIL_DELIVERY_CONFIG_INVALID,
      `SMTP_SECURE=${bad} must fail closed`,
    );
  }
  console.log('A2-B2-12 PASS smtp_secure_strict=true invalid_fails_closed=true');
});
