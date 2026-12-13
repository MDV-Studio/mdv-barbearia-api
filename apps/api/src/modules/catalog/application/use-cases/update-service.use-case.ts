import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { ServiceItem } from '../../domain/entities';
import {
  SERVICE_REPOSITORY,
  type ServiceRepository,
} from '../../domain/repositories';
import type { UpdateServiceCommand } from '../commands';

@Injectable()
export class UpdateServiceUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: ServiceRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    serviceId: string,
    actorUserId: string,
    command: UpdateServiceCommand,
  ): Promise<ServiceItem> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const previous = await this.serviceRepository.findById(
        tenantId,
        serviceId,
      );

      if (!previous) {
        throw new ResourceNotFoundError('Serviço não encontrado.');
      }

      const updated = await this.serviceRepository.update(
        tenantId,
        serviceId,
        command.props,
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'SERVICE_UPDATED',
        entity: 'services',
        entityId: updated.id,
        before: {
          name: previous.name,
          durationMin: previous.durationMin,
          priceCents: previous.priceCents,
          prepayDiscountMode: previous.prepayDiscountMode,
          prepayDiscountPercent: previous.prepayDiscountPercent,
          active: previous.active,
        },
        after: {
          name: updated.name,
          durationMin: updated.durationMin,
          priceCents: updated.priceCents,
          prepayDiscountMode: updated.prepayDiscountMode,
          prepayDiscountPercent: updated.prepayDiscountPercent,
          active: updated.active,
        },
      });

      return updated;
    });
  }
}
