export const BOOKING_STATUS_CREDENTIAL = Symbol('BOOKING_STATUS_CREDENTIAL');

export interface BookingStatusCredential {
  issue(tenantId: string, appointmentId: string): string;
  verifies(tenantId: string, appointmentId: string, authorization?: string): boolean;
}
