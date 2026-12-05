// A4 (MVP H1) RBAC metadata decorator.
import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_METADATA = 'permissions';

export const RequirePermissions = (...codes: string[]): MethodDecorator &
  ClassDecorator => SetMetadata(PERMISSIONS_METADATA, codes);
