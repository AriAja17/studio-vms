import { Controller, Get } from '@nestjs/common';

/**
 * Spike-scope health endpoint only.
 * No booking, availability, pricing or payment behaviour is implemented here.
 */
@Controller()
export class AppController {
  @Get('health')
  health(): { status: string; scope: string } {
    return { status: 'ok', scope: 'db09-db10-spike-only' };
  }
}
