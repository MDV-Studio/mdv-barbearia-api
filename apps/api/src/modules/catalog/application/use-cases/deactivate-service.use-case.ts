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

@Injectable()
export class DeactivateServiceUseCase {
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
  ): Promise<ServiceItem> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.serviceRepository.findById(
        tenantId,
        serviceId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Serviço não encontrado.');
      }

      const deactivated = await this.serviceRepository.update(
        tenantId,
        serviceId,
        { active: false },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'SERVICE_DEACTIVATED',
        entity: 'services',
        entityId: deactivated.id,
        before: { active: existing.active },
        after: { active: false },
      });

      return deactivated;
    });
  }
}
