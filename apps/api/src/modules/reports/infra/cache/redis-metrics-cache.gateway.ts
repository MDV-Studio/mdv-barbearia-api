import { Injectable } from '@nestjs/common';
import { LogLevel } from '../../../../shared/domain/enums';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { ReportPeriod } from '../../domain/enums';
import type { MetricsCacheGateway } from '../../domain/gateways';
import type { BarberDashboardMetrics } from '../../domain/interfaces';

@Injectable()
export class RedisMetricsCacheGateway implements MetricsCacheGateway {
  constructor(
    private readonly redisService: RedisService,
    private readonly logger: StructuredLoggerService,
  ) {}

  async getDashboardMetrics(
    tenantId: string,
    professionalId: string | null,
    period: ReportPeriod,
  ): Promise<BarberDashboardMetrics | null> {
    const key = this.buildKey(tenantId, professionalId, period);

    try {
      const raw = await this.redisService.client.get(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as BarberDashboardMetrics;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Falha ao ler cache de métricas no Redis (${key}): ${message}`,
        RedisMetricsCacheGateway.name,
      );
      return null;
    }
  }

  async setDashboardMetrics(
    metrics: BarberDashboardMetrics,
    ttlSeconds: number,
  ): Promise<void> {
    const key = this.buildKey(
      metrics.tenantId,
      metrics.professionalId,
      metrics.period,
    );

    try {
      await this.redisService.client.set(
        key,
        JSON.stringify(metrics),
        'EX',
        Math.max(30, ttlSeconds),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Falha ao gravar cache de métricas no Redis (${key}): ${message}`,
        RedisMetricsCacheGateway.name,
      );
    }
  }

  private buildKey(
    tenantId: string,
    professionalId: string | null,
    period: ReportPeriod,
  ): string {
    const scope = professionalId ?? 'all';
    return `reports:dashboard:${tenantId}:${scope}:${period}`;
  }
}
