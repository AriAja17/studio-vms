// A5 (MVP H2) equipment catalog HTTP. Public reads; mutations require session +
// `equipment:manage`. CSRF Origin check at controller level. Error envelope
// `{ error: { code, message, traceId, details? } }`; validation failure -> 400 INVALID_REQUEST.
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { OriginGuard } from '../auth/origin.guard';
import { SessionService } from '../auth/session.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { RbacService } from '../rbac/rbac.service';
import { validateEquipmentCreate, validateEquipmentUpdate } from './equipment.dto';
import { requireSessionPermission } from './status-all-access';
import { EquipmentService, EquipmentView } from './equipment.service';

interface RequestLike {
  headers: { cookie?: string };
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

function notFound(message: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message });
}

@Controller('equipment')
@UseGuards(OriginGuard)
export class EquipmentController {
  constructor(
    private readonly equipment: EquipmentService,
    private readonly sessionService: SessionService,
    private readonly rbacService: RbacService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  // Public; default active-only. `?status=all` requires session + equipment:read.
  @Get()
  async list(@Query('status') status: string | undefined, @Req() request: RequestLike): Promise<EquipmentView[]> {
    if (status === 'all') {
      await this.requireStatusAllAccess(request, 'equipment:read');
      return this.equipment.listAll();
    }
    return this.equipment.listActive();
  }

  // Public; 404 NOT_FOUND if missing. Non-ACTIVE records 404 unless
  // `?status=all` + valid session + equipment:read; otherwise 404 (never 401).
  @Get(':id')
  async get(
    @Param('id') id: string,
    @Query('status') status: string | undefined,
    @Req() request: RequestLike,
  ): Promise<EquipmentView> {
    const equipment = await this.equipment.get(id);
    if (!equipment) throw notFound('Equipment not found.');
    if (equipment.status !== 'ACTIVE') {
      if (status !== 'all') throw notFound('Equipment not found.');
      // F1 (H8 follow-up): non-ACTIVE + status=all is returned only to a caller
      // with a valid session AND equipment:read; unauthenticated (401) /
      // forbidden (403) from `requireStatusAllAccess` becomes 404 NOT_FOUND
      // (never 401 for this case); any other (DB/runtime) error is rethrown
      // -> 500. `requireStatusAllAccess` still enforces session + permission on
      // the authorized path (unchanged behavior for `?status=all` lists).
      try {
        await this.requireStatusAllAccess(request, 'equipment:read');
      } catch (err) {
        if (err instanceof UnauthorizedException || err instanceof ForbiddenException) {
          throw notFound('Equipment not found.');
        }
        throw err;
      }
    }
    return equipment;
  }

  @Post()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('equipment:manage')
  async create(@Body() body: unknown): Promise<EquipmentView> {
    const parsed = validateEquipmentCreate(body);
    if (!parsed.ok) throw invalidRequest('Equipment request is invalid.');
    return this.equipment.create(parsed.value);
  }

  @Patch(':id')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('equipment:manage')
  async update(@Param('id') id: string, @Body() body: unknown): Promise<EquipmentView> {
    const parsed = validateEquipmentUpdate(body);
    if (!parsed.ok) throw invalidRequest('Equipment request is invalid.');
    const equipment = await this.equipment.update(id, parsed.value);
    if (!equipment) throw notFound('Equipment not found.');
    return equipment;
  }

  // Hard delete; 404 NOT_FOUND if missing.
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('equipment:manage')
  async remove(@Param('id') id: string): Promise<void> {
    const removed = await this.equipment.remove(id);
    if (!removed) throw notFound('Equipment not found.');
  }

  // Manual session + permission check for `?status=all` on public reads (a
  // public GET cannot also carry unconditional guards). Single shared helper.
  private async requireStatusAllAccess(request: RequestLike, code: string): Promise<void> {
    await requireSessionPermission(request, code, {
      sessionService: this.sessionService,
      rbacService: this.rbacService,
      prisma: this.prisma,
    });
  }
}
