import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { STOREFRONT_CACHE, type StorefrontCache } from '../../domain/gateways/storefront-cache.gateway';
import { PUBLIC_BOOKING_REPOSITORY, type PublicBookingRepository } from '../../domain/repositories/public-booking.repository';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class GetStorefrontUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PUBLIC_BOOKING_REPOSITORY) private readonly repository: PublicBookingRepository,
    @Inject(STOREFRONT_CACHE) private readonly cache: StorefrontCache,
    private readonly resolveTenant: ResolvePublicTenantUseCase,
  ) {}

  async execute(slug: string) {
    const tenant = await this.resolveTenant.execute(slug);
    const cached = await this.cache.get(tenant.id);
    if (cached) {
      return { ...cached, tenant };
    }

    const storefront = await this.unitOfWork.runInTenantTransaction(tenant.id, () => this.repository.storefront(tenant));
    await this.cache.set(tenant.id, storefront);
    return storefront;
  }
}
