import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { TimeOffEntry } from '../../domain/entities';
import {
  AVAILABILITY_CACHE_INVALIDATOR,
  type AvailabilityCacheInvalidator,
} from '../../domain/gateways';
import {
  STAFF_REPOSITORY,
  type StaffRepository,
} from '../../domain/repositories';
import type { CreateTimeOffCommand } from '../commands';

@Injectable()
export class CreateTimeOffUseCase {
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
    command: CreateTimeOffCommand,
  ): Promise<TimeOffEntry> {
    const created = await this.unitOfWork.runInTenantTransaction(
      tenantId,
      async () => {
        const existing = await this.staffRepository.findProfessionalById(
          tenantId,
          professionalId,
        );
        if (!existing) {
          throw new ResourceNotFoundError('Profissional não encontrado.');
        }

        return this.staffRepository.createTimeOff({
          tenantId,
          professionalId,
          startsAt: new Date(command.props.startsAt),
          endsAt: new Date(command.props.endsAt),
          reason: command.props.reason,
        });
      },
    );

    await this.availabilityCacheInvalidator.invalidateProfessional(
      tenantId,
      professionalId,
    );

    return created;
  }
}
