import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { AVAILABILITY_CACHE, type AvailabilityCache } from '../../domain/gateways/availability-cache.gateway';
import { AVAILABILITY_REPOSITORY, type AvailabilityRepository } from '../../domain/repositories/availability.repository';
import { calculateAvailability } from '../../domain/services/calculate-availability';
import type { GetAvailabilityCommand } from '../commands/get-availability.command';

@Injectable()
export class GetAvailabilityUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AVAILABILITY_REPOSITORY) private readonly repository: AvailabilityRepository,
    @Inject(AVAILABILITY_CACHE) private readonly cache: AvailabilityCache,
  ) {}

  execute(user: AuthenticatedUser, command: GetAvailabilityCommand) {
    if (user.role === UserRole.PROFESSIONAL && user.professionalId !== command.props.professionalId) {
      throw new ResourceNotFoundError('Profissional não encontrado.');
    }
    return this.forProfessional(user.tenantId, command);
  }

  async forProfessional(tenantId: string, command: GetAvailabilityCommand) {
    const { professionalId, serviceIds, date } = command.props;
    const settings = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.repository.settings(tenantId, professionalId, serviceIds),
    );
    if (!settings) {
      throw new ResourceNotFoundError('Profissional ou serviços indisponíveis.');
    }

    const cached = await this.cache.get(tenantId, professionalId, date, settings.timezone);
    let day = cached.day;
    if (!day) {
      day = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
        this.repository.day(tenantId, professionalId, date, settings.timezone),
      );
      if (cached.revision !== null) {
        await this.cache.set(tenantId, professionalId, date, settings.timezone, cached.revision, day);
      }
    }

    return {
      date,
      timezone: settings.timezone,
      slots: calculateAvailability(professionalId, date, day, settings, new Date()),
    };
  }
}
