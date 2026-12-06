// Shared session + permission check for `?status=all` on public catalog reads.
// A public GET cannot carry unconditional guards, so the check is applied
// manually when the `status=all` query flag is present. Identical behavior for
// Studio and Equipment controllers (extracted, no behavior change):
//   no session -> 401 UNAUTHENTICATED
//   session user missing / not ACTIVE -> 401 UNAUTHENTICATED
//   session active but permission missing -> 403 FORBIDDEN
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { SESSION_COOKIE, SessionService, parseCookieHeader } from '../auth/session.service';
import { RbacService } from '../rbac/rbac.service';

export interface StatusAllRequestLike {
  headers: { cookie?: string };
}

export interface StatusAllAccessDeps {
  sessionService: SessionService;
  rbacService: RbacService;
  prisma: PrismaClient;
}

export async function requireSessionPermission(
  request: StatusAllRequestLike,
  code: string,
  deps: StatusAllAccessDeps,
): Promise<void> {
  const rawToken = parseCookieHeader(request.headers.cookie)[SESSION_COOKIE];
  const session = rawToken ? await deps.sessionService.validate(rawToken) : null;
  if (!session) {
    throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
  }
  const user = await deps.prisma.user.findUnique({
    where: { id: session.userId },
    select: { accountStatus: true },
  });
  if (!user || user.accountStatus !== 'ACTIVE') {
    throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
  }
  if (!(await deps.rbacService.hasPermission(session.userId, code))) {
    throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' });
  }
}
