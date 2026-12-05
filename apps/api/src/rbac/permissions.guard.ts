// A4 (MVP H1) permission guard. Enforces the permission codes declared with
// @RequirePermissions against the authenticated user's effective permissions.
// Fails closed when there is no authenticated user or any required code is
// missing.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RbacService } from './rbac.service';
import { PERMISSIONS_METADATA } from './require-permissions.decorator';

interface RequestLike {
  user?: { id: string };
}

function forbidden(): ForbiddenException {
  return new ForbiddenException({
    code: 'FORBIDDEN',
    message: 'You do not have permission to perform this action.',
  });
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly rbac: RbacService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_METADATA, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (required.length === 0) return true;

    const request = context.switchToHttp().getRequest<RequestLike>();
    const user = request.user;
    if (!user) throw forbidden();

    for (const code of required) {
      if (!(await this.rbac.hasPermission(user.id, code))) throw forbidden();
    }
    return true;
  }
}
