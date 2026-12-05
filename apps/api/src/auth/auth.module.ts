import { Inject, Module, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { PasswordService } from './password.service';
import { SmtpTokenDelivery, loadSmtpConfigFromEnv } from './smtp-token-delivery';

export const PRISMA_CLIENT = 'PRISMA_CLIENT';

@Module({
  controllers: [AuthController],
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
  ],
})
export class AuthModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
