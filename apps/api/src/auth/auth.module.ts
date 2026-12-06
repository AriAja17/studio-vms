import { Inject, Module, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { OriginGuard } from './origin.guard';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { SessionAuthGuard } from './session-auth.guard';
import { SmtpTokenDelivery, loadSmtpConfigFromEnv } from './smtp-token-delivery';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { EquipmentController } from '../catalog/equipment.controller';
import { EquipmentService } from '../catalog/equipment.service';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RbacController } from '../rbac/rbac.controller';
import { RbacService } from '../rbac/rbac.service';
import { StudioController } from '../catalog/studio.controller';
import { StudioService } from '../catalog/studio.service';

export { PRISMA_CLIENT };

@Module({
  controllers: [AuthController, RbacController, StudioController, EquipmentController],
  providers: [
    {
      provide: PRISMA_CLIENT,
      useFactory: (): PrismaClient => new PrismaClient(),
    },
    {
      provide: AccountService,
      useFactory: (prisma: PrismaClient): AccountService =>
        new AccountService(
          prisma,
          new PasswordService(),
          new SmtpTokenDelivery(loadSmtpConfigFromEnv()),
        ),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: SessionService,
      useFactory: (prisma: PrismaClient): SessionService => new SessionService(prisma),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: RbacService,
      useFactory: (prisma: PrismaClient): RbacService => new RbacService(prisma),
      inject: [PRISMA_CLIENT],
    },
    OriginGuard,
    SessionAuthGuard,
    PermissionsGuard,
    {
      provide: StudioService,
      useFactory: (prisma: PrismaClient): StudioService => new StudioService(prisma),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: EquipmentService,
      useFactory: (prisma: PrismaClient): EquipmentService => new EquipmentService(prisma),
      inject: [PRISMA_CLIENT],
    },
  ],
})
export class AuthModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
