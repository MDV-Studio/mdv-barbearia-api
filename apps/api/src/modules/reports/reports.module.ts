import { Module } from '@nestjs/common';
import {
  EnqueueMetricsRefreshUseCase,
  ExtractTenantMetricsUseCase,
  GetBarberDashboardUseCase,
} from './application/use-cases';
import {
  METRICS_CACHE_GATEWAY,
  METRICS_JOB_QUEUE,
} from './domain/gateways';
import { REPORTS_METRICS_REPOSITORY } from './domain/repositories';
import { RedisMetricsCacheGateway } from './infra/cache/redis-metrics-cache.gateway';
import { ReportsMetricsPrismaRepository } from './infra/persistence/prisma/reports-metrics.prisma.repository';
import { BullMqMetricsJobQueueGateway } from './infra/queues/bullmq-metrics-job-queue.gateway';
import { ReportsMetricsWorker } from './infra/queues/reports-metrics.worker';
import { ReportsController } from './presentation/http/controllers/reports.controller';

@Module({
  controllers: [ReportsController],
  providers: [
    BullMqMetricsJobQueueGateway,
    {
      provide: METRICS_JOB_QUEUE,
      useExisting: BullMqMetricsJobQueueGateway,
    },
    {
      provide: METRICS_CACHE_GATEWAY,
      useClass: RedisMetricsCacheGateway,
    },
    {
      provide: REPORTS_METRICS_REPOSITORY,
      useClass: ReportsMetricsPrismaRepository,
    },
    GetBarberDashboardUseCase,
    ExtractTenantMetricsUseCase,
    EnqueueMetricsRefreshUseCase,
    ReportsMetricsWorker,
  ],
  exports: [GetBarberDashboardUseCase, EnqueueMetricsRefreshUseCase],
})
export class ReportsModule {}
