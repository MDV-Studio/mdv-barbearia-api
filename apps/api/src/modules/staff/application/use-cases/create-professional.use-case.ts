import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { Professional } from '../../domain/entities';
import {
  STAFF_REPOSITORY,
  type StaffRepository,
} from '../../domain/repositories';
import type { CreateProfessionalCommand } from '../commands';

@Injectable()
export class CreateProfessionalUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(STAFF_REPOSITORY)
    private readonly staffRepository: StaffRepository,
  ) {}

  execute(
    tenantId: string,
    command: CreateProfessionalCommand,
  ): Promise<Professional> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.staffRepository.createProfessional({
        tenantId,
        ...command.props,
      }),
    );
  }
}
