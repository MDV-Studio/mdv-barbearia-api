import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CommandValidationError } from '../../src/shared/domain/errors';
import { PublicAvailabilityDaysCommand } from '../../src/modules/public-booking/application/commands/public-availability-days.command';
import { GetPublicAvailabilityDaysUseCase } from '../../src/modules/public-booking/application/use-cases/get-public-availability-days.use-case';
import type { GetPublicAvailabilityUseCase } from '../../src/modules/public-booking/application/use-cases/get-public-availability.use-case';

const SERVICE_ID = '11111111-1111-4111-8111-111111111111';
const PRO_ID = '22222222-2222-4222-8222-222222222222';

describe('PublicAvailabilityDays', () => {
  it('validates date ranges and rejects inverted or excessive spans', () => {
    const valid = new PublicAvailabilityDaysCommand({
      from: '2026-12-23',
      to: '2026-12-25',
      serviceIds: SERVICE_ID,
    });
    assert.equal(valid.props.professionalId, 'any');
    assert.deepEqual(valid.props.serviceIds, [SERVICE_ID]);

    assert.throws(
      () =>
        new PublicAvailabilityDaysCommand({
          from: '2026-12-25',
          to: '2026-12-23',
          serviceIds: SERVICE_ID,
        }),
      CommandValidationError,
    );

    assert.throws(
      () =>
        new PublicAvailabilityDaysCommand({
          from: '2026-01-01',
          to: '2026-04-01',
          serviceIds: SERVICE_ID,
        }),
      CommandValidationError,
    );
  });

  it('aggregates hasSlots per day in the requested window', async () => {
    const calledDates: string[] = [];
    const stubAvailability = {
      execute: async (_slug: string, cmd: { props: { date: string } }) => {
        calledDates.push(cmd.props.date);
        return {
          date: cmd.props.date,
          timezone: 'America/Maceio',
          slots:
            cmd.props.date === '2026-12-24'
              ? []
              : [
                  {
                    professionalId: PRO_ID,
                    startsAt: `${cmd.props.date}T12:00:00.000Z`,
                    endsAt: `${cmd.props.date}T12:45:00.000Z`,
                  },
                ],
        };
      },
    } as unknown as GetPublicAvailabilityUseCase;

    const useCase = new GetPublicAvailabilityDaysUseCase(stubAvailability);

    const result = await useCase.execute(
      'almir-barber',
      new PublicAvailabilityDaysCommand({
        from: '2026-12-23',
        to: '2026-12-25',
        professionalId: 'any',
        serviceIds: SERVICE_ID,
      }),
    );

    assert.deepEqual(result, {
      days: [
        { date: '2026-12-23', hasSlots: true },
        { date: '2026-12-24', hasSlots: false },
        { date: '2026-12-25', hasSlots: true },
      ],
    });
    assert.equal(calledDates.length, 3);
  });
});
