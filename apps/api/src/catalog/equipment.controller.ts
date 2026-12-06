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
import { SESSION_COOKIE, SessionService, parseCookieHeader } from '../auth/session.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { RbacService } from '../rbac/rbac.service';
import { validateEquipmentCreate, validateEquipmentUpdate } from './equipment.dto';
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
      await this.requirePermission(request, 'equipment:read');
      return this.equipment.listAll();
    }
    return this.equipment.listActive();
  }

  // Public; 404 NOT_FOUND if missing.
  @Get(':id')
  async get(@Param('id') id: string): Promise<EquipmentView> {
    const equipment = await this.equipment.get(id);
    if (!equipment) throw notFound('Equipment not found.');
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

  // Manual session + permission check for `?status=all` on the public list
  // route (a public GET cannot also carry unconditional guards).
  private async requirePermission(request: RequestLike, code: string): Promise<void> {
    const rawToken = parseCookieHeader(request.headers.cookie)[SESSION_COOKIE];
    const session = rawToken ? await this.sessionService.validate(rawToken) : null;
    if (!session) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
    }
    const user = await this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { accountStatus: true },
    });
    if (!user || user.accountStatus !== 'ACTIVE') {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
    }
    if (!(await this.rbacService.hasPermission(session.userId, code))) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' });
    }
  }
}
