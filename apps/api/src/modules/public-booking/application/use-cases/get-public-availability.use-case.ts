import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { GetAvailabilityCommand } from '../../../scheduling/application/commands/get-availability.command';
import { GetAvailabilityUseCase } from '../../../scheduling/application/use-cases/get-availability.use-case';
import { PUBLIC_BOOKING_REPOSITORY, type PublicBookingRepository } from '../../domain/repositories/public-booking.repository';
import type { PublicAvailabilityCommand } from '../commands/public-availability.command';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class GetPublicAvailabilityUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PUBLIC_BOOKING_REPOSITORY) private readonly repository: PublicBookingRepository,
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly getAvailability: GetAvailabilityUseCase,
  ) {}

  async execute(slug: string, command: PublicAvailabilityCommand) {
    const tenant = await this.resolveTenant.execute(slug);
    const { date, professionalId, serviceIds } = command.props;
    if (professionalId !== 'any') {
      return this.getAvailability.forProfessional(tenant.id, new GetAvailabilityCommand(command.props));
    }

    const ids = await this.unitOfWork.runInTenantTransaction(tenant.id, () =>
      this.repository.availableProfessionalIds(tenant.id, serviceIds),
    );
    const slots = [];
    for (const id of ids) {
      try {
        const availability = await this.getAvailability.forProfessional(
          tenant.id, new GetAvailabilityCommand({ date, serviceIds, professionalId: id }),
        );
        slots.push(...availability.slots);
      } catch (error) {
        if (!(error instanceof ResourceNotFoundError)) {
          throw error;
        }
      }
    }
    return { date, timezone: tenant.timezone, slots: slots.sort((left, right) => left.startsAt.localeCompare(right.startsAt)) };
  }
}
