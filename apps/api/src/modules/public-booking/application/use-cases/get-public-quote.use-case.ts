import { Injectable } from '@nestjs/common';
import { QuoteBookingUseCase } from '../../../scheduling/application/use-cases/quote-booking.use-case';
import type { PublicQuoteCommand } from '../commands/public-quote.command';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class GetPublicQuoteUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly quoteBooking: QuoteBookingUseCase,
  ) {}

  async execute(slug: string, command: PublicQuoteCommand) {
    const tenant = await this.resolveTenant.execute(slug);
    return this.quoteBooking.execute(tenant.id, command.props.professionalId, command.props.serviceIds);
  }
}
