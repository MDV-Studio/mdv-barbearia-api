import type { MetricsSource, ReportPeriod } from '../enums';
import type { ChannelRevenueMetric } from './channel-revenue-metric.interface';
import type { DashboardSummary } from './dashboard-summary.interface';
import type { DashboardTimelinePoint } from './dashboard-timeline-point.interface';
import type { MethodRevenueMetric } from './method-revenue-metric.interface';
import type { TopServiceMetric } from './top-service-metric.interface';

export interface BarberDashboardMetrics {
  tenantId: string;
  professionalId: string | null;
  period: ReportPeriod;
  timezone: string;
  rangeStart: string;
  rangeEnd: string;
  generatedAt: string;
  source: MetricsSource;
  summary: DashboardSummary;
  timeline: DashboardTimelinePoint[];
  topServices: TopServiceMetric[];
  revenueByChannel: ChannelRevenueMetric[];
  revenueByMethod: MethodRevenueMetric[];
}
