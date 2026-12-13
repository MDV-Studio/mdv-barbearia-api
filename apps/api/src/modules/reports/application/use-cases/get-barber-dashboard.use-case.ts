import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ForbiddenError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { MetricsSource } from '../../domain/enums';
import {
  METRICS_CACHE_GATEWAY,
  type MetricsCacheGateway,
} from '../../domain/gateways';
import type { BarberDashboardMetrics } from '../../domain/interfaces';
import {
  REPORTS_METRICS_REPOSITORY,
  type ReportsMetricsRepository,
} from '../../domain/repositories';
import { aggregateDashboardMetrics } from '../../domain/services/aggregate-dashboard-metrics';
import { resolvePeriodWindow } from '../../domain/services/resolve-period-window';
import type { GetBarberDashboardCommand } from '../commands';

@Injectable()
export class GetBarberDashboardUseCase {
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

  async execute(
    actor: AuthenticatedUser,
    command: GetBarberDashboardCommand,
  ): Promise<BarberDashboardMetrics> {
    const effectiveProfessionalId = this.resolveEffectiveProfessionalId(
      actor,
      command.props.professionalId,
    );
    const { period, refresh } = command.props;

    if (!refresh) {
      const cached = await this.metricsCacheGateway.getDashboardMetrics(
        actor.tenantId,
        effectiveProfessionalId,
        period,
      );

      if (cached) {
        return {
          ...cached,
          source: MetricsSource.CACHE,
        };
      }
    }

    const timezone =
      (await this.reportsMetricsRepository.findTenantTimezone(actor.tenantId)) ??
      'America/Maceio';

    const now = new Date();
    const window = resolvePeriodWindow(period, timezone, now);

    const { appointments, payments } =
      await this.unitOfWork.runInTenantTransaction(actor.tenantId, async () => {
        const [completedAppointments, paidPayments] = await Promise.all([
          this.reportsMetricsRepository.findCompletedAppointments(
            actor.tenantId,
            window.rangeStart,
            window.rangeEnd,
            effectiveProfessionalId,
          ),
          this.reportsMetricsRepository.findPaidPayments(
            actor.tenantId,
            window.rangeStart,
            window.rangeEnd,
            effectiveProfessionalId,
          ),
        ]);

        return {
          appointments: completedAppointments,
          payments: paidPayments,
        };
      });

    const metrics = aggregateDashboardMetrics({
      tenantId: actor.tenantId,
      professionalId: effectiveProfessionalId,
      period,
      timezone,
      window,
      appointments,
      payments,
      generatedAt: now,
      source: MetricsSource.LIVE,
    });

    await this.metricsCacheGateway.setDashboardMetrics(
      metrics,
      this.cacheTtlSeconds,
    );

    return metrics;
  }

  private resolveEffectiveProfessionalId(
    actor: AuthenticatedUser,
    requestedProfessionalId?: string,
  ): string | null {
    if (actor.role === UserRole.PROFESSIONAL) {
      if (!actor.professionalId) {
        throw new ForbiddenError(
          'Seu usuário ainda não está vinculado a um profissional.',
        );
      }

      if (
        requestedProfessionalId &&
        requestedProfessionalId !== actor.professionalId
      ) {
        throw new ForbiddenError(
          'Profissionais só podem visualizar as próprias métricas.',
        );
      }

      return actor.professionalId;
    }

    return requestedProfessionalId ?? null;
  }
}
