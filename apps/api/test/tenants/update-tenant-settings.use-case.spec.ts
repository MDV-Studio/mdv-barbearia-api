import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { PaymentMethod } from '@mdv-barbearia-api/shared';
import { UpdateTenantSettingsCommand } from '../../src/modules/tenants/application/commands';
import { UpdateTenantSettingsUseCase } from '../../src/modules/tenants/application/use-cases';
import { TenantSettings } from '../../src/modules/tenants/domain/entities';
import {
  CommissionBase,
  LateCancelPolicy,
} from '../../src/modules/tenants/domain/enums';
import type { TenantRepository } from '../../src/modules/tenants/domain/repositories';
import type { AuditLogEntry } from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';

describe('UpdateTenantSettingsUseCase', () => {
  it('updates tenant settings inside RLS transaction and records immutable audit log', async () => {
    const tenantId = randomUUID();
    const ownerId = randomUUID();
    const auditLogs: AuditLogEntry[] = [];
    const rlsTenants: string[] = [];

    let currentSettings = new TenantSettings({
      tenantId,
      defaultPrepayDiscountPercent: 0,
      prepayDiscountMethods: [PaymentMethod.PIX],
      prepayDiscountPixPercent: null,
      holdMinutes: 10,
      counterPixExpiresMinutes: 15,
      minNoticeMinutes: 30,
      maxAdvanceDays: 30,
      cancelDeadlineHours: 4,
      lateCancelPolicy: LateCancelPolicy.RETAIN_FULL,
      requirePaymentToComplete: false,
      commissionBase: CommissionBase.GROSS_AFTER_DISCOUNT,
      marginAlertPercent: null,
      updatedAt: new Date(),
    });

    const unitOfWork: UnitOfWork = {
      async runInTenantTransaction(id, work) {
        rlsTenants.push(id);
        return work();
      },
      async runInTransaction(work) {
        return work();
      },
    };

    const tenantRepository: TenantRepository = {
      async findOverviewById() {
        return null;
      },
      async findSettingsByTenantId() {
        return currentSettings;
      },
      async upsertProfile() {
        throw new Error('Not used');
      },
      async upsertSettings(_id, input) {
        currentSettings = new TenantSettings({
          ...currentSettings,
          ...input,
          updatedAt: new Date(),
        });
        return currentSettings;
      },
    };

    const auditLogger: AuditLogger = {
      async record(entry) {
        auditLogs.push(entry);
      },
    };

    const useCase = new UpdateTenantSettingsUseCase(
      unitOfWork,
      tenantRepository,
      auditLogger,
    );

    const updated = await useCase.execute(
      tenantId,
      ownerId,
      new UpdateTenantSettingsCommand({
        defaultPrepayDiscountPercent: 10,
        prepayDiscountPixPercent: 12,
        prepayDiscountMethods: [PaymentMethod.PIX, PaymentMethod.CREDIT_CARD],
        holdMinutes: 12,
      }),
    );

    assert.deepEqual(rlsTenants, [tenantId]);
    assert.equal(updated.defaultPrepayDiscountPercent, 10);
    assert.equal(updated.prepayDiscountPixPercent, 12);
    assert.equal(updated.holdMinutes, 12);

    assert.equal(auditLogs.length, 1);
    assert.equal(auditLogs[0].action, 'TENANT_SETTINGS_UPDATED');
    assert.equal(auditLogs[0].entity, 'tenant_settings');
    assert.equal(auditLogs[0].userId, ownerId);
    assert.equal(auditLogs[0].before?.defaultPrepayDiscountPercent, 0);
    assert.equal(auditLogs[0].after?.defaultPrepayDiscountPercent, 10);
  });
});
