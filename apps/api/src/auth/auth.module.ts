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
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RbacController } from '../rbac/rbac.controller';
import { RbacService } from '../rbac/rbac.service';

export { PRISMA_CLIENT };

@Module({
  controllers: [AuthController, RbacController],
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
  ],
})
export class AuthModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
