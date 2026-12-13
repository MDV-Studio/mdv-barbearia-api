import { calculateQuote, PaymentChannel, PaymentMethod, PaymentMode } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { AVAILABILITY_REPOSITORY, type AvailabilityRepository } from '../../domain/repositories/availability.repository';

@Injectable()
export class QuoteBookingUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AVAILABILITY_REPOSITORY) private readonly availability: AvailabilityRepository,
  ) {}

  async execute(tenantId: string, professionalId: string, serviceIds: string[]) {
    const details = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.availability.settings(tenantId, professionalId, serviceIds),
    );
    if (!details) {
      throw new ResourceNotFoundError('Profissional ou serviços indisponíveis.');
    }
    const input = { items: details.items, settings: details.pricing };
    const online = {
      ...input, paymentMode: PaymentMode.PREPAID_FULL, paymentChannel: PaymentChannel.ONLINE_PSP,
    };
    return {
      onlinePix: calculateQuote({ ...online, paymentMethod: PaymentMethod.PIX }),
      ...(details.pricing.prepayDiscountMethods.includes(PaymentMethod.CREDIT_CARD)
        ? { onlineCard: calculateQuote({ ...online, paymentMethod: PaymentMethod.CREDIT_CARD }) }
        : {}),
      onSite: calculateQuote({
        ...input, paymentMode: PaymentMode.ON_SITE, paymentMethod: PaymentMethod.OTHER,
        paymentChannel: PaymentChannel.CASH_REGISTER,
      }),
    };
  }
}
