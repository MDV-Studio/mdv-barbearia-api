import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { ListTimeOffsCommand } from '../../src/modules/staff/application/commands';
import { ListTimeOffsUseCase } from '../../src/modules/staff/application/use-cases';
import {
  Professional,
  TimeOffEntry,
} from '../../src/modules/staff/domain/entities';
import type { StaffRepository } from '../../src/modules/staff/domain/repositories';
import {
  CommandValidationError,
  ForbiddenError,
  ResourceNotFoundError,
} from '../../src/shared/domain/errors';
import type { UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const PRO_1 = '22222222-2222-4222-8222-222222222221';
const PRO_2 = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';

const stubUow: UnitOfWork = {
  runInTransaction: async (fn) => fn(),
  runInTenantTransaction: async (_tenantId, fn) => fn(),
};

describe('ListTimeOffsUseCase', () => {
  it('validates optional from/to range and rejects inverted windows', () => {
    const valid = new ListTimeOffsCommand({
      from: '2026-12-25T00:00:00-03:00',
      to: '2026-12-25T23:59:59-03:00',
    });
    assert.equal(valid.props.from, '2026-12-25T00:00:00-03:00');

    assert.throws(
      () =>
        new ListTimeOffsCommand({
          from: '2026-12-26T00:00:00Z',
          to: '2026-12-25T00:00:00Z',
        }),
      CommandValidationError,
    );
  });

  it('enforces professional RBAC scope and lists time-offs inside tenant transaction', async () => {
    const pro = new Professional({
      id: PRO_1,
      tenantId: TENANT_ID,
      name: 'Carlos',
      bio: null,
      photoUrl: null,
      active: true,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const entry = new TimeOffEntry({
      id: '44444444-4444-4444-8444-444444444444',
      tenantId: TENANT_ID,
      professionalId: PRO_1,
      startsAt: new Date('2026-12-25T15:00:00Z'),
      endsAt: new Date('2026-12-25T16:00:00Z'),
      reason: 'Almoço',
      createdAt: new Date(),
    });

    const repo = {
      findProfessionalById: async (_tenantId: string, id: string) =>
        id === PRO_1 ? pro : null,
      listTimeOffs: async () => [entry],
    } as unknown as StaffRepository;

    const useCase = new ListTimeOffsUseCase(stubUow, repo);
    const cmd = new ListTimeOffsCommand({});

    const ownerResult = await useCase.execute(
      {
        userId: USER_ID,
        tenantId: TENANT_ID,
        role: UserRole.OWNER,
        professionalId: null,
        canRegisterPayments: true,
        permissions: [],
      },
      PRO_1,
      cmd,
    );
    assert.equal(ownerResult.length, 1);
    assert.equal(ownerResult[0].reason, 'Almoço');

    await assert.rejects(
      () =>
        useCase.execute(
          {
            userId: USER_ID,
            tenantId: TENANT_ID,
            role: UserRole.PROFESSIONAL,
            professionalId: PRO_1,
            canRegisterPayments: false,
            permissions: [],
          },
          PRO_2,
          cmd,
        ),
      ForbiddenError,
    );

    await assert.rejects(
      () =>
        useCase.execute(
          {
            userId: USER_ID,
            tenantId: TENANT_ID,
            role: UserRole.OWNER,
            professionalId: null,
            canRegisterPayments: true,
            permissions: [],
          },
          PRO_2,
          cmd,
        ),
      ResourceNotFoundError,
    );
  });
});
