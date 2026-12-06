// A5 (MVP H2) studio catalog HTTP. Public reads; mutations require session +
// permissions. CSRF Origin check at controller level. Error envelope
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
import { validateStudioCreate, validateStudioUpdate } from './studio.dto';
import { StudioService, StudioView } from './studio.service';

interface RequestLike {
  headers: { cookie?: string };
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

function notFound(message: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message });
}

@Controller('studios')
@UseGuards(OriginGuard)
export class StudioController {
  constructor(
    private readonly studios: StudioService,
    private readonly sessionService: SessionService,
    private readonly rbacService: RbacService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  // Public; default active-only. `?status=all` requires session + studio:read.
  @Get()
  async list(@Query('status') status: string | undefined, @Req() request: RequestLike): Promise<StudioView[]> {
    if (status === 'all') {
      await this.requirePermission(request, 'studio:read');
      return this.studios.listAll();
    }
    return this.studios.listActive();
  }

  // Public; 404 NOT_FOUND if missing.
  @Get(':id')
  async get(@Param('id') id: string): Promise<StudioView> {
    const studio = await this.studios.get(id);
    if (!studio) throw notFound('Studio not found.');
    return studio;
  }

  @Post()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:create')
  async create(@Body() body: unknown): Promise<StudioView> {
    const parsed = validateStudioCreate(body);
    if (!parsed.ok) throw invalidRequest('Studio request is invalid.');
    return this.studios.create(parsed.value);
  }

  @Patch(':id')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:update')
  async update(@Param('id') id: string, @Body() body: unknown): Promise<StudioView> {
    const parsed = validateStudioUpdate(body);
    if (!parsed.ok) throw invalidRequest('Studio request is invalid.');
    const studio = await this.studios.update(id, parsed.value);
    if (!studio) throw notFound('Studio not found.');
    return studio;
  }

  // Sets status INACTIVE; idempotent; child_bookings FK forbids hard delete.
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:update')
  async deactivate(@Param('id') id: string): Promise<void> {
    await this.studios.deactivate(id);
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
