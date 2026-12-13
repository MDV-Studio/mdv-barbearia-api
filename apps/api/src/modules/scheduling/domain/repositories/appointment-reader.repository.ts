import type { AppointmentDetail } from '../interfaces/appointment-detail.interface';
import type { AppointmentQuery } from '../interfaces/appointment-query.interface';
import type { AppointmentSummary } from '../interfaces/appointment-summary.interface';

export const APPOINTMENT_READER = Symbol('APPOINTMENT_READER');

export interface AppointmentReader {
  list(tenantId: string, query: AppointmentQuery): Promise<AppointmentSummary[]>;
  detail(tenantId: string, id: string, professionalId?: string, customerId?: string): Promise<AppointmentDetail | null>;
  listForCustomer(tenantId: string, customerId: string): Promise<AppointmentDetail[]>;
}
