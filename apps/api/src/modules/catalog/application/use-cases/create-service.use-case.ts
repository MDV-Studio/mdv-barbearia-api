import { Inject, Injectable } from '@nestjs/common';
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
import type { CreateServiceCommand } from '../commands';

@Injectable()
export class CreateServiceUseCase {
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
    actorUserId: string,
    command: CreateServiceCommand,
  ): Promise<ServiceItem> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const created = await this.serviceRepository.create({
        tenantId,
        ...command.props,
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'SERVICE_CREATED',
        entity: 'services',
        entityId: created.id,
        after: {
          name: created.name,
          durationMin: created.durationMin,
          priceCents: created.priceCents,
          prepayDiscountMode: created.prepayDiscountMode,
          prepayDiscountPercent: created.prepayDiscountPercent,
        },
      });

      return created;
    });
  }
}
