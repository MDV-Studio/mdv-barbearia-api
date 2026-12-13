import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { TenantOverview } from '../../domain/entities';
import {
  TENANT_REPOSITORY,
  type TenantRepository,
} from '../../domain/repositories';

@Injectable()
export class GetTenantOverviewUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepository,
  ) {}

  execute(tenantId: string): Promise<TenantOverview> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const overview = await this.tenantRepository.findOverviewById(tenantId);
      if (!overview) {
        throw new ResourceNotFoundError('Barbearia não encontrada.');
      }
      return overview;
    });
  }
}
