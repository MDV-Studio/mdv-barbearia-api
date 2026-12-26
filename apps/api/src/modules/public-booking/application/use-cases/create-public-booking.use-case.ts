import { PaymentMode } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { InitiateOnlineBookingPaymentUseCase } from '../../../payments/application/use-cases';
import { CreateOnlineHoldCommand } from '../../../scheduling/application/commands/create-online-hold.command';
import type { CreatePublicBookingCommand } from '../../../scheduling/application/commands/create-public-booking.command';
import { CreateBookingUseCase } from '../../../scheduling/application/use-cases/create-booking.use-case';
import {
  BOOKING_STATUS_CREDENTIAL,
  type BookingStatusCredential,
} from '../../domain/gateways/booking-status-credential.gateway';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class CreatePublicBookingUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly createBooking: CreateBookingUseCase,
    private readonly initiateOnlinePayment: InitiateOnlineBookingPaymentUseCase,
    @Inject(BOOKING_STATUS_CREDENTIAL)
    private readonly credential: BookingStatusCredential,
  ) {}

  async execute(slug: string, command: CreatePublicBookingCommand) {
    const tenant = await this.resolveTenant.execute(slug);
    const { body, key } = command.props;

    if (body.paymentMode === PaymentMode.PREPAID_FULL && body.onlineMethod) {
      const holdCommand = new CreateOnlineHoldCommand(key, {
        professionalId: body.professionalId,
        serviceIds: body.serviceIds,
        startsAt: body.startsAt,
        customer: body.customer,
        source: body.source,
        paymentMethod: body.onlineMethod,
      });
      const booking = await this.createBooking.hold(tenant.id, holdCommand);
      const expiresAt = booking.holdExpiresAt
        ? new Date(booking.holdExpiresAt)
        : new Date(Date.now() + 10 * 60_000);

      const payment = await this.initiateOnlinePayment.execute({
        tenantId: tenant.id,
        tenantSlug: slug,
        appointmentId: booking.id,
        amountCents: booking.totalNetCents,
        method: body.onlineMethod,
        payerName: body.customer.name,
        payerEmail: body.customer.email,
        idempotencyKey: key,
        expiresAt,
      });

      return {
        appointmentId: booking.id,
        status: booking.status,
        financialStatus: booking.financialStatus,
        holdExpiresAt: booking.holdExpiresAt,
        totalNetCents: booking.totalNetCents,
        statusToken: this.credential.issue(tenant.id, booking.id),
        payment,
      };
    }

    const booking = await this.createBooking.bookOnSite(tenant.id, command);
    return {
      appointmentId: booking.id,
      status: booking.status,
      financialStatus: booking.financialStatus,
      holdExpiresAt: booking.holdExpiresAt,
      totalNetCents: booking.totalNetCents,
      statusToken: this.credential.issue(tenant.id, booking.id),
      payment: null,
    };
  }
}
