import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { PUBLIC_BOOKING_REPOSITORY, type PublicBookingRepository } from '../../domain/repositories/public-booking.repository';

@Injectable()
export class ResolvePublicTenantUseCase {
  constructor(@Inject(PUBLIC_BOOKING_REPOSITORY) private readonly repository: PublicBookingRepository) {}

  async execute(slug: string) {
    const tenant = await this.repository.findTenant(slug);
    if (!tenant) {
      throw new ResourceNotFoundError('Barbearia não encontrada.');
    }
    return tenant;
  }
}
