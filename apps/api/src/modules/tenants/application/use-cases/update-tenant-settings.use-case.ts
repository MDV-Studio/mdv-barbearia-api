import { Inject, Injectable } from '@nestjs/common';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { TenantSettings } from '../../domain/entities';
import {
  TENANT_REPOSITORY,
  type TenantRepository,
} from '../../domain/repositories';
import type { UpdateTenantSettingsCommand } from '../commands';

@Injectable()
export class UpdateTenantSettingsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    actorUserId: string,
    command: UpdateTenantSettingsCommand,
  ): Promise<TenantSettings> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const previous =
        await this.tenantRepository.findSettingsByTenantId(tenantId);
      const updated = await this.tenantRepository.upsertSettings(
        tenantId,
        command.props,
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'TENANT_SETTINGS_UPDATED',
        entity: 'tenant_settings',
        entityId: tenantId,
        before: previous ? { ...previous } : null,
        after: { ...updated },
      });

      return updated;
    });
  }
}
