import { AppointmentFinancialStatus } from '@mdv-barbearia-api/shared';

export function appointmentFinancialStatus(
  current: AppointmentFinancialStatus,
  totalNetCents: number,
  paidTotalCents: number,
): AppointmentFinancialStatus {
  if (paidTotalCents === 0) {
    return AppointmentFinancialStatus.UNPAID;
  }
  if (paidTotalCents < totalNetCents) {
    return AppointmentFinancialStatus.PARTIALLY_PAID;
  }
  return current === AppointmentFinancialStatus.PENDING_REVIEW
    ? AppointmentFinancialStatus.PENDING_REVIEW
    : AppointmentFinancialStatus.PAID;
}
