import type { AppointmentFinancialStatus, AppointmentStatus, QuotedItem } from '@mdv-barbearia-api/shared';

export interface BookingResult {
  id: string;
  professionalId: string;
  customerId: string | null;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  financialStatus: AppointmentFinancialStatus;
  totalGrossCents: number;
  totalDiscountCents: number;
  totalNetCents: number;
  paidTotalCents: number;
  holdExpiresAt: string | null;
  items: QuotedItem[];
}
