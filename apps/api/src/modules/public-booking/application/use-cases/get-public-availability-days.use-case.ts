import { Injectable } from '@nestjs/common';
import { PublicAvailabilityCommand } from '../commands/public-availability.command';
import type { PublicAvailabilityDaysCommand } from '../commands/public-availability-days.command';
import { GetPublicAvailabilityUseCase } from './get-public-availability.use-case';

@Injectable()
export class GetPublicAvailabilityDaysUseCase {
  constructor(
    private readonly getAvailability: GetPublicAvailabilityUseCase,
  ) {}

  async execute(slug: string, command: PublicAvailabilityDaysCommand) {
    const { from, to, professionalId, serviceIds } = command.props;
    const dates = enumerateDates(from, to);
    const days = await Promise.all(
      dates.map(async (date) => {
        const result = await this.getAvailability.execute(
          slug,
          new PublicAvailabilityCommand({ date, professionalId, serviceIds }),
        );
        return { date, hasSlots: result.slots.length > 0 };
      }),
    );

    return { days };
  }
}

function enumerateDates(from: string, to: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  while (cursor.getTime() <= end.getTime()) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}
