export interface AppointmentPolicy {
  timezone: string;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
  requirePaymentToComplete: boolean;
  receptionManualDiscountLimitCents: number | null;
}
