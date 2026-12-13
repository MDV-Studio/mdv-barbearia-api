import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import {
  AVAILABILITY_CACHE_INVALIDATOR,
  type AvailabilityCacheInvalidator,
} from '../../domain/gateways';
import {
  STAFF_REPOSITORY,
  type StaffRepository,
} from '../../domain/repositories';

@Injectable()
export class DeleteTimeOffUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(STAFF_REPOSITORY)
    private readonly staffRepository: StaffRepository,
    @Inject(AVAILABILITY_CACHE_INVALIDATOR)
    private readonly availabilityCacheInvalidator: AvailabilityCacheInvalidator,
  ) {}

  async execute(
    tenantId: string,
    professionalId: string,
    timeOffId: string,
  ): Promise<void> {
    await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const deleted = await this.staffRepository.deleteTimeOff(
        tenantId,
        professionalId,
        timeOffId,
      );
      if (!deleted) {
        throw new ResourceNotFoundError('Bloqueio/folga não encontrado.');
      }
    });

    await this.availabilityCacheInvalidator.invalidateProfessional(
      tenantId,
      professionalId,
    );
  }
}
