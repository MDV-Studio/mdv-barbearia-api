import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { MetricsSource, ReportPeriod } from '../../domain/enums';
import {
  METRICS_CACHE_GATEWAY,
  type MetricsCacheGateway,
} from '../../domain/gateways';
import {
  REPORTS_METRICS_REPOSITORY,
  type ReportsMetricsRepository,
} from '../../domain/repositories';
import { aggregateDashboardMetrics } from '../../domain/services/aggregate-dashboard-metrics';
import { resolvePeriodWindow } from '../../domain/services/resolve-period-window';

const ALL_PERIODS: readonly ReportPeriod[] = [
  ReportPeriod.DAY,
  ReportPeriod.MONTH,
  ReportPeriod.SEMESTER,
  ReportPeriod.YEAR,
];

export interface ExtractMetricsSummary {
  tenantsProcessed: number;
  snapshotsGenerated: number;
}

@Injectable()
export class ExtractTenantMetricsUseCase {
  private readonly cacheTtlSeconds: number;

  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(REPORTS_METRICS_REPOSITORY)
    private readonly reportsMetricsRepository: ReportsMetricsRepository,
    @Inject(METRICS_CACHE_GATEWAY)
    private readonly metricsCacheGateway: MetricsCacheGateway,
    private readonly configService?: ConfigService,
  ) {
    this.cacheTtlSeconds = Number(
      this.configService?.get<number>('REPORTS_CACHE_TTL_SECONDS', 1200) ?? 1200,
    );
  }

  async executeForTenant(tenantId: string): Promise<ExtractMetricsSummary> {
    const timezone =
      (await this.reportsMetricsRepository.findTenantTimezone(tenantId)) ??
      'America/Maceio';

    const professionalIds = await this.unitOfWork.runInTenantTransaction(
      tenantId,
      () => this.reportsMetricsRepository.findActiveProfessionalIds(tenantId),
    );

    const snapshotsGenerated = await this.computeAndCacheTenantSnapshots(
      tenantId,
      timezone,
      professionalIds,
    );

    return {
      tenantsProcessed: 1,
      snapshotsGenerated,
    };
  }

  async executeForAllActiveTenants(): Promise<ExtractMetricsSummary> {
    const targets =
      await this.reportsMetricsRepository.findActiveTenantTargets();
    let snapshotsGenerated = 0;

    for (const target of targets) {
      const professionalIds = await this.unitOfWork.runInTenantTransaction(
        target.tenantId,
        () =>
          this.reportsMetricsRepository.findActiveProfessionalIds(
            target.tenantId,
          ),
      );

      snapshotsGenerated += await this.computeAndCacheTenantSnapshots(
        target.tenantId,
        target.timezone,
        professionalIds,
      );
    }

    return {
      tenantsProcessed: targets.length,
      snapshotsGenerated,
    };
  }

  private async computeAndCacheTenantSnapshots(
    tenantId: string,
    timezone: string,
    professionalIds: readonly string[],
  ): Promise<number> {
    const scopes: Array<string | null> = [null, ...professionalIds];
    const now = new Date();
    let count = 0;

    for (const period of ALL_PERIODS) {
      const window = resolvePeriodWindow(period, timezone, now);

      for (const professionalId of scopes) {
        const { appointments, payments } =
          await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
            const [completedAppointments, paidPayments] = await Promise.all([
              this.reportsMetricsRepository.findCompletedAppointments(
                tenantId,
                window.rangeStart,
                window.rangeEnd,
                professionalId,
              ),
              this.reportsMetricsRepository.findPaidPayments(
                tenantId,
                window.rangeStart,
                window.rangeEnd,
                professionalId,
              ),
            ]);

            return {
              appointments: completedAppointments,
              payments: paidPayments,
            };
          });

        const metrics = aggregateDashboardMetrics({
          tenantId,
          professionalId,
          period,
          timezone,
          window,
          appointments,
          payments,
          generatedAt: now,
          source: MetricsSource.CACHE,
        });

        await this.metricsCacheGateway.setDashboardMetrics(
          metrics,
          this.cacheTtlSeconds,
        );
        count += 1;
      }
    }

    return count;
  }
}
