import { Inject, Injectable } from '@nestjs/common';
import type { CreatePublicBookingCommand } from '../../../scheduling/application/commands/create-public-booking.command';
import { CreateBookingUseCase } from '../../../scheduling/application/use-cases/create-booking.use-case';
import { BOOKING_STATUS_CREDENTIAL, type BookingStatusCredential } from '../../domain/gateways/booking-status-credential.gateway';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class CreatePublicBookingUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly createBooking: CreateBookingUseCase,
    @Inject(BOOKING_STATUS_CREDENTIAL) private readonly credential: BookingStatusCredential,
  ) {}

  async execute(slug: string, command: CreatePublicBookingCommand) {
    const tenant = await this.resolveTenant.execute(slug);
    const booking = await this.createBooking.bookOnSite(tenant.id, command);
    return {
      appointmentId: booking.id,
      status: booking.status,
      financialStatus: booking.financialStatus,
      holdExpiresAt: booking.holdExpiresAt,
      totalNetCents: booking.totalNetCents,
      statusToken: this.credential.issue(tenant.id, booking.id),
    };
  }
}
