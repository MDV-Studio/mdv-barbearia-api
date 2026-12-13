import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { ServiceItem } from '../../domain/entities';
import {
  SERVICE_REPOSITORY,
  type ServiceRepository,
} from '../../domain/repositories';

@Injectable()
export class ListServicesUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: ServiceRepository,
  ) {}

  execute(tenantId: string, includeInactive = false): Promise<ServiceItem[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.serviceRepository.findAll(tenantId, includeInactive),
    );
  }
}
