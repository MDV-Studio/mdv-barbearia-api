import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { BOOKING_STATUS_CREDENTIAL, type BookingStatusCredential } from '../../domain/gateways/booking-status-credential.gateway';
import { PUBLIC_BOOKING_REPOSITORY, type PublicBookingRepository } from '../../domain/repositories/public-booking.repository';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class GetPublicBookingStatusUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PUBLIC_BOOKING_REPOSITORY) private readonly repository: PublicBookingRepository,
    @Inject(BOOKING_STATUS_CREDENTIAL) private readonly credential: BookingStatusCredential,
    private readonly resolveTenant: ResolvePublicTenantUseCase,
  ) {}

  async execute(slug: string, appointmentId: string, authorization?: string) {
    const tenant = await this.resolveTenant.execute(slug);
    if (!this.credential.verifies(tenant.id, appointmentId, authorization)) {
      throw new ResourceNotFoundError('Reserva não encontrada.');
    }

    const status = await this.unitOfWork.runInTenantTransaction(tenant.id, () =>
      this.repository.bookingStatus(tenant.id, appointmentId),
    );
    if (!status) {
      throw new ResourceNotFoundError('Reserva não encontrada.');
    }
    return status;
  }
}
