import type { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';

export interface AppointmentWriteState {
  id: string;
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
  financialStatus: AppointmentFinancialStatus;
  totalGrossCents: number;
  totalNetCents: number;
  paidTotalCents: number;
  manualDiscountCents: number;
  manualDiscountReason: string | null;
  holdExpiresAt: Date | null;
}
