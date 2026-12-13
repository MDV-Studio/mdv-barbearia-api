import type { AppointmentFinancialStatus, AppointmentSource, AppointmentStatus } from '@mdv-barbearia-api/shared';

export interface AppointmentSummary {
  id: string;
  customerId: string | null;
  professionalId: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  financialStatus: AppointmentFinancialStatus;
  source: AppointmentSource;
  totalNetCents: number;
  paidTotalCents: number;
}
