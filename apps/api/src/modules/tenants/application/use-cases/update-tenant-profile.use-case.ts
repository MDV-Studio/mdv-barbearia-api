import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { TenantProfile } from '../../domain/entities';
import {
  TENANT_REPOSITORY,
  type TenantRepository,
} from '../../domain/repositories';
import type { UpdateTenantProfileCommand } from '../commands';

@Injectable()
export class UpdateTenantProfileUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepository,
  ) {}

  execute(
    tenantId: string,
    command: UpdateTenantProfileCommand,
  ): Promise<TenantProfile> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.tenantRepository.upsertProfile(tenantId, command.props),
    );
  }
}
