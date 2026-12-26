import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UpdateBotSettingsCommand } from '../../src/modules/messaging/application/commands';
import { UpdateBotSettingsUseCase } from '../../src/modules/messaging/application/use-cases';
import { WhatsappAccount } from '../../src/modules/messaging/domain/entities';
import { WhatsappAccountStatus } from '../../src/modules/messaging/domain/enums';
import type { WhatsappAccountRepository } from '../../src/modules/messaging/domain/repositories';
import { ResourceNotFoundError } from '../../src/shared/domain/errors';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';

const stubUow: UnitOfWork = {
  runInTransaction: async (fn) => fn(),
  runInTenantTransaction: async (_tenantId, fn) => fn(),
};

describe('UpdateBotSettingsUseCase', () => {
  it('toggles botEnabled and records immutable audit entry', async () => {
    const audits: unknown[] = [];
    const current = new WhatsappAccount({
      id: '33333333-3333-4333-8333-333333333333',
      tenantId: TENANT_ID,
      wabaId: 'waba-1',
      phoneNumberId: 'phone-1',
      displayPhoneNumber: '+5582999990000',
      encryptedAccessToken: 'enc-token',
      status: WhatsappAccountStatus.CONNECTED,
      botEnabled: true,
      lastHealthCheckAt: new Date(),
      updatedAt: new Date(),
    });

    const repo = {
      findByTenantId: async () => current,
      updateBotEnabled: async (_tenantId: string, botEnabled: boolean) =>
        new WhatsappAccount({ ...current, botEnabled }),
    } as unknown as WhatsappAccountRepository;

    const auditLogger: AuditLogger = {
      record: async (entry) => {
        audits.push(entry);
      },
    };

    const useCase = new UpdateBotSettingsUseCase(stubUow, repo, auditLogger);
    const updated = await useCase.execute(
      TENANT_ID,
      USER_ID,
      new UpdateBotSettingsCommand({ botEnabled: false }),
    );

    assert.equal(updated.botEnabled, false);
    assert.equal(audits.length, 1);
  });

  it('throws ResourceNotFoundError when WhatsApp account is not configured', async () => {
    const repo = {
      findByTenantId: async () => null,
    } as unknown as WhatsappAccountRepository;
    const auditLogger: AuditLogger = { record: async () => undefined };

    const useCase = new UpdateBotSettingsUseCase(stubUow, repo, auditLogger);
    await assert.rejects(
      () =>
        useCase.execute(
          TENANT_ID,
          USER_ID,
          new UpdateBotSettingsCommand({ botEnabled: true }),
        ),
      ResourceNotFoundError,
    );
  });
});
