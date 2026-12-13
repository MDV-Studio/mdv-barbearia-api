import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { ProfessionalServiceLink } from '../../domain/entities';
import {
  STAFF_REPOSITORY,
  type StaffRepository,
} from '../../domain/repositories';
import type { SetProfessionalServicesCommand } from '../commands';

@Injectable()
export class SetProfessionalServicesUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(STAFF_REPOSITORY)
    private readonly staffRepository: StaffRepository,
  ) {}

  execute(
    tenantId: string,
    professionalId: string,
    command: SetProfessionalServicesCommand,
  ): Promise<ProfessionalServiceLink[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.staffRepository.findProfessionalById(
        tenantId,
        professionalId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Profissional não encontrado.');
      }

      return this.staffRepository.replaceProfessionalServices(
        tenantId,
        professionalId,
        command.props.services,
      );
    });
  }
}
