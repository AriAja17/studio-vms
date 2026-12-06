// A6 (MVP H3) pricing HTTP. Public preview-only quote; no persistence.
// Body validated -> 400 INVALID_REQUEST; unknown studio/equipment -> 404 NOT_FOUND.
import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { validateQuoteBody } from '../availability/availability.dto';
import { Quote, PricingService } from './pricing.service';

@Controller()
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Post('quotes')
  @HttpCode(200)
  async quote(@Body() body: unknown): Promise<Quote> {
    const parsed = validateQuoteBody(body);
    if (!parsed.ok) throw new BadRequestException({ code: 'INVALID_REQUEST', message: 'Quote request is invalid.' });
    return this.pricing.buildQuote(parsed.value);
  }
}
