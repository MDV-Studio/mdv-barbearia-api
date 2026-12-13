import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  CreateTimeOffCommand,
  SetWorkingHoursCommand,
} from '../../src/modules/staff/application/commands';
import {
  CreateTimeOffUseCase,
  SetWorkingHoursUseCase,
} from '../../src/modules/staff/application/use-cases';
import {
  Professional,
  TimeOffEntry,
  WorkingHourEntry,
} from '../../src/modules/staff/domain/entities';
import type { AvailabilityCacheInvalidator } from '../../src/modules/staff/domain/gateways';
import type { StaffRepository } from '../../src/modules/staff/domain/repositories';
import { CommandValidationError } from '../../src/shared/domain/errors';
import type { UnitOfWork } from '../../src/shared/domain/ports';

describe('Staff WorkingHours & TimeOff Use Cases (RF14-RF15)', () => {
  it('rejects invalid working hours break range and inverted time-off range', () => {
    assert.throws(
      () =>
        new SetWorkingHoursCommand({
          days: [
            {
              weekday: 1,
              startTime: '09:00',
              endTime: '18:00',
              breakStart: '19:00',
              breakEnd: '20:00',
            },
          ],
        }),
      CommandValidationError,
    );

    assert.throws(
      () =>
        new CreateTimeOffCommand({
          startsAt: '2026-12-20T18:00:00.000Z',
          endsAt: '2026-12-20T12:00:00.000Z',
        }),
      CommandValidationError,
    );
  });

  it('invalidates availability cache whenever working hours or time-off are changed', async () => {
    const tenantId = randomUUID();
    const professionalId = randomUUID();
    const invalidated: string[] = [];

    const unitOfWork: UnitOfWork = {
      async runInTenantTransaction(_id, work) {
        return work();
      },
      async runInTransaction(work) {
        return work();
      },
    };

    const invalidator: AvailabilityCacheInvalidator = {
      async invalidateProfessional(tId, pId) {
        invalidated.push(`${tId}:${pId}`);
      },
    };

    const professional = new Professional({
      id: professionalId,
      tenantId,
      name: 'Carlos',
      bio: null,
      photoUrl: null,
      active: true,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const repository: StaffRepository = {
      async findAllProfessionals() {
        return [professional];
      },
      async findProfessionalById() {
        return professional;
      },
      async createProfessional() {
        return professional;
      },
      async updateProfessional() {
        return professional;
      },
      async replaceProfessionalServices() {
        return [];
      },
      async replaceWorkingHours(tId, pId, items) {
        return items.map(
          (item) =>
            new WorkingHourEntry({
              id: randomUUID(),
              tenantId: tId,
              professionalId: pId,
              ...item,
            }),
        );
      },
      async listTimeOffs() {
        return [];
      },
      async createTimeOff(input) {
        return new TimeOffEntry({
          id: randomUUID(),
          ...input,
          createdAt: new Date(),
        });
      },
      async deleteTimeOff() {
        return true;
      },
    };

    const setWorkingHoursUseCase = new SetWorkingHoursUseCase(
      unitOfWork,
      repository,
      invalidator,
    );
    const createTimeOffUseCase = new CreateTimeOffUseCase(
      unitOfWork,
      repository,
      invalidator,
    );

    const hours = await setWorkingHoursUseCase.execute(
      tenantId,
      professionalId,
      new SetWorkingHoursCommand({
        days: [
          {
            weekday: 1,
            startTime: '09:00',
            endTime: '19:00',
            breakStart: '12:00',
            breakEnd: '13:30',
          },
        ],
      }),
    );

    const timeOff = await createTimeOffUseCase.execute(
      tenantId,
      professionalId,
      new CreateTimeOffCommand({
        startsAt: '2026-12-20T12:00:00.000Z',
        endsAt: '2026-12-20T22:00:00.000Z',
        reason: 'Folga',
      }),
    );

    assert.equal(hours.length, 1);
    assert.equal(timeOff.reason, 'Folga');
    assert.deepEqual(invalidated, [
      `${tenantId}:${professionalId}`,
      `${tenantId}:${professionalId}`,
    ]);
  });
});
