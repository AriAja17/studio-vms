// A4 (MVP H1) CSRF origin guard.
// Mitigating control for state-changing requests: for POST/PUT/PATCH/DELETE a
// present `Origin` header must equal the configured application origin. A
// missing Origin header is allowed for non-browser clients (server-to-server,
// tests, curl) that do not send one; this is a documented limitation, not an
// authentication mechanism.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const DEFAULT_APP_ORIGIN = 'http://localhost:3000';

interface RequestLike {
  method?: string;
  headers: { origin?: string };
}

@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestLike>();
    const method = (request.method ?? '').toUpperCase();
    if (!MUTATING_METHODS.has(method)) return true;

    const origin = request.headers.origin;
    // Absent Origin: allow non-browser clients (documented above).
    if (origin === undefined || origin === null) return true;

    const expected = process.env.APP_ORIGIN ?? DEFAULT_APP_ORIGIN;
    if (origin !== expected) {
      throw new ForbiddenException({
        code: 'CSRF_ORIGIN_REJECTED',
        message: 'Cross-site request rejected.',
      });
    }
    return true;
  }
}
