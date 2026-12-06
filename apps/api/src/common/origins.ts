// Shared origin parsing for the CORS allowlist (main.ts) and the CSRF
// OriginGuard. Comma-separated list; entries are trimmed; empty entries are
// dropped. `undefined` falls back to `defaults`.
export const DEFAULT_CORS_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];
export const DEFAULT_APP_ORIGIN = 'http://localhost:3000';

export function parseOrigins(value?: string, defaults: string[] = DEFAULT_CORS_ORIGINS): string[] {
  if (value === undefined) return [...defaults];
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}
