import type { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';

export interface CustomerHistory {
  appointments: {
    id: string;
    professionalId: string;
    startsAt: string;
    status: AppointmentStatus;
    financialStatus: AppointmentFinancialStatus;
  }[];
  noShowCount: number;
  totalSpentCents: number;
  preferredPaymentMethods: string[];
}
