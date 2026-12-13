import type { ReportPeriod } from '../enums';
import type { BarberDashboardMetrics } from '../interfaces';

export const METRICS_CACHE_GATEWAY = Symbol('METRICS_CACHE_GATEWAY');

export interface MetricsCacheGateway {
  getDashboardMetrics(
    tenantId: string,
    professionalId: string | null,
    period: ReportPeriod,
  ): Promise<BarberDashboardMetrics | null>;
  setDashboardMetrics(
    metrics: BarberDashboardMetrics,
    ttlSeconds: number,
  ): Promise<void>;
}
