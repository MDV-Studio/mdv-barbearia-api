import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import {
  CreateServiceCommand,
  UpdateServiceCommand,
} from '../../src/modules/catalog/application/commands';
import {
  CreateServiceUseCase,
  UpdateServiceUseCase,
} from '../../src/modules/catalog/application/use-cases';
import { ServiceItem } from '../../src/modules/catalog/domain/entities';
import type { ServiceRepository } from '../../src/modules/catalog/domain/repositories';
import { CommandValidationError } from '../../src/shared/domain/errors';
import type { AuditLogEntry } from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';

describe('Catalog Service Use Cases (RF06-RF08)', () => {
  it('rejects float priceCents and missing custom discount percent via Zod', () => {
    assert.throws(
      () =>
        new CreateServiceCommand({
          name: 'Corte',
          durationMin: 30,
          priceCents: 49.9,
        }),
      CommandValidationError,
    );

    assert.throws(
      () =>
        new CreateServiceCommand({
          name: 'Corte',
          durationMin: 30,
          priceCents: 5000,
          prepayDiscountMode: PrepayDiscountMode.CUSTOM,
        }),
      CommandValidationError,
    );
  });

  it('creates and updates service inside RLS transaction recording audit logs', async () => {
    const tenantId = randomUUID();
    const ownerId = randomUUID();
    const auditLogs: AuditLogEntry[] = [];
    const services: ServiceItem[] = [];

    const unitOfWork: UnitOfWork = {
      async runInTenantTransaction(_id, work) {
        return work();
      },
      async runInTransaction(work) {
        return work();
      },
    };

    const auditLogger: AuditLogger = {
      async record(entry) {
        auditLogs.push(entry);
      },
    };

    const repository: ServiceRepository = {
      async findAll() {
        return services;
      },
      async findById(tId, sId) {
        return services.find((s) => s.tenantId === tId && s.id === sId) ?? null;
      },
      async create(input) {
        const item = new ServiceItem({
          id: randomUUID(),
          ...input,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        services.push(item);
        return item;
      },
      async update(tId, sId, input) {
        const idx = services.findIndex((s) => s.tenantId === tId && s.id === sId);
        const current = services[idx];
        const updated = new ServiceItem({
          ...current,
          ...input,
          updatedAt: new Date(),
        });
        services[idx] = updated;
        return updated;
      },
    };

    const createUseCase = new CreateServiceUseCase(
      unitOfWork,
      repository,
      auditLogger,
    );
    const updateUseCase = new UpdateServiceUseCase(
      unitOfWork,
      repository,
      auditLogger,
    );

    const created = await createUseCase.execute(
      tenantId,
      ownerId,
      new CreateServiceCommand({
        name: 'Corte Degradê',
        durationMin: 45,
        priceCents: 5000,
      }),
    );

    const updated = await updateUseCase.execute(
      tenantId,
      created.id,
      ownerId,
      new UpdateServiceCommand({
        priceCents: 5500,
        prepayDiscountMode: PrepayDiscountMode.CUSTOM,
        prepayDiscountPercent: 8,
      }),
    );

    assert.equal(updated.priceCents, 5500);
    assert.equal(auditLogs.length, 2);
    assert.equal(auditLogs[1].action, 'SERVICE_UPDATED');
    assert.equal(auditLogs[1].before?.priceCents, 5000);
    assert.equal(auditLogs[1].after?.priceCents, 5500);
  });
});
