import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  ResourceNotFoundError,
} from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { TimeOffEntry } from '../../domain/entities';
import { STAFF_REPOSITORY, type StaffRepository } from '../../domain/repositories';
import type { ListTimeOffsCommand } from '../commands';

@Injectable()
export class ListTimeOffsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(STAFF_REPOSITORY)
    private readonly staffRepository: StaffRepository,
  ) {}

  async execute(
    actor: AuthenticatedUser,
    professionalId: string,
    command: ListTimeOffsCommand,
  ): Promise<TimeOffEntry[]> {
    if (
      actor.role === UserRole.PROFESSIONAL &&
      actor.professionalId !== professionalId
    ) {
      throw new ForbiddenError(
        'Profissionais só podem consultar os próprios bloqueios de agenda.',
      );
    }

    const range = {
      from: command.props.from ? new Date(command.props.from) : undefined,
      to: command.props.to ? new Date(command.props.to) : undefined,
    };

    return this.unitOfWork.runInTenantTransaction(actor.tenantId, async () => {
      const professional = await this.staffRepository.findProfessionalById(
        actor.tenantId,
        professionalId,
      );

      if (!professional) {
        throw new ResourceNotFoundError('Profissional não encontrado.');
      }

      return this.staffRepository.listTimeOffs(
        actor.tenantId,
        professionalId,
        range,
      );
    });
  }
}
