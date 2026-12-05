// A4 (MVP H1) example guarded RBAC endpoint. Authorization only for the MVP
// scope (WF-18/WF-19): proves session auth + permission guard wiring.
import { Controller, Get, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PermissionsGuard } from './permissions.guard';
import { RbacService } from './rbac.service';
import { RequirePermissions } from './require-permissions.decorator';

@Controller('rbac')
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  @Get('roles')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('role:read')
  async listRoles() {
    return this.rbacService.listRoles();
  }
}
