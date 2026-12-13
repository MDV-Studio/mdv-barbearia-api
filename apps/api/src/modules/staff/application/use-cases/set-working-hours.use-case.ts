import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { WorkingHourEntry } from '../../domain/entities';
import {
  AVAILABILITY_CACHE_INVALIDATOR,
  type AvailabilityCacheInvalidator,
} from '../../domain/gateways';
import {
  STAFF_REPOSITORY,
  type StaffRepository,
} from '../../domain/repositories';
import type { SetWorkingHoursCommand } from '../commands';

@Injectable()
export class SetWorkingHoursUseCase {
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
    command: SetWorkingHoursCommand,
  ): Promise<WorkingHourEntry[]> {
    const saved = await this.unitOfWork.runInTenantTransaction(
      tenantId,
      async () => {
        const existing = await this.staffRepository.findProfessionalById(
          tenantId,
          professionalId,
        );
        if (!existing) {
          throw new ResourceNotFoundError('Profissional não encontrado.');
        }

        return this.staffRepository.replaceWorkingHours(
          tenantId,
          professionalId,
          command.props.days,
        );
      },
    );

    await this.availabilityCacheInvalidator.invalidateProfessional(
      tenantId,
      professionalId,
    );

    return saved;
  }
}
