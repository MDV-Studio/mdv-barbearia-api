export const AppointmentFinancialStatus = {
  UNPAID: 'unpaid',
  PARTIALLY_PAID: 'partially_paid',
  PENDING_REVIEW: 'pending_review',
  PAID: 'paid',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;

export type AppointmentFinancialStatus =
  (typeof AppointmentFinancialStatus)[keyof typeof AppointmentFinancialStatus];
