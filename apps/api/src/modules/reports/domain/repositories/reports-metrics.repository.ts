import type {
  RawCompletedAppointment,
  RawPaidPayment,
  TenantScheduleTarget,
} from '../interfaces';

export const REPORTS_METRICS_REPOSITORY = Symbol('REPORTS_METRICS_REPOSITORY');

export interface ReportsMetricsRepository {
  findActiveTenantTargets(): Promise<TenantScheduleTarget[]>;
  findTenantTimezone(tenantId: string): Promise<string | null>;
  findActiveProfessionalIds(tenantId: string): Promise<string[]>;
  findCompletedAppointments(
    tenantId: string,
    rangeStart: Date,
    rangeEnd: Date,
    professionalId: string | null,
  ): Promise<RawCompletedAppointment[]>;
  findPaidPayments(
    tenantId: string,
    rangeStart: Date,
    rangeEnd: Date,
    professionalId: string | null,
  ): Promise<RawPaidPayment[]>;
}
