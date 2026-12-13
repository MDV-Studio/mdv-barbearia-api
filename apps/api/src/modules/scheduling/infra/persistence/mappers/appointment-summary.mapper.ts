import type { AppointmentSummary } from '../../../domain/interfaces/appointment-summary.interface';

export class AppointmentSummaryMapper {
  static select = {
    id: true, customerId: true, professionalId: true, startsAt: true, endsAt: true,
    status: true, financialStatus: true, source: true, totalNetCents: true, paidTotalCents: true,
  } as const;

  static toDomain(row: Omit<AppointmentSummary, 'startsAt' | 'endsAt'> & {
    startsAt: Date;
    endsAt: Date;
  }): AppointmentSummary {
    return { ...row, startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString() };
  }
}
