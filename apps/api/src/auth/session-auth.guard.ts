// A4 (MVP H1) session authentication guard.
// Resolves the opaque session cookie to a user; attaches a minimal user object
// to the request. Never exposes hashes, tokens, or internal session ids.
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { SESSION_COOKIE, SessionService, parseCookieHeader } from './session.service';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  accountStatus: string;
}

interface RequestLike {
  headers: { cookie?: string };
  user?: AuthUser;
}

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'UNAUTHENTICATED',
    message: 'Authentication required.',
  });
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestLike>();
    const rawToken = parseCookieHeader(request.headers.cookie)[SESSION_COOKIE];
    const session = rawToken ? await this.sessions.validate(rawToken) : null;
    if (!session) throw unauthenticated();

    const user = await this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, fullName: true, email: true, accountStatus: true },
    });
    // MVP H1: reject sessions whose account is no longer ACTIVE (suspended/deactivated
    // after issuance). Today no lifecycle transition exists; the guard keeps sessions
    // fail-closed relative to account status once one is introduced.
    if (!user || user.accountStatus !== 'ACTIVE') throw unauthenticated();

    request.user = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      accountStatus: user.accountStatus,
    };
    return true;
  }
}
