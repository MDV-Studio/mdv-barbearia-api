import type { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';

export interface PublicBookingStatus {
  appointmentId: string;
  status: AppointmentStatus;
  financialStatus: AppointmentFinancialStatus;
  holdExpiresAt: string | null;
}
