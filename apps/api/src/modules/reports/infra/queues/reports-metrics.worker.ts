import {
  Inject,
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, type Job } from 'bullmq';
import { AlertSeverity, LogLevel } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, type AlertNotifier } from '../../../../shared/domain/ports';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import { ExtractTenantMetricsUseCase } from '../../application/use-cases';
import {
  BullMqMetricsJobQueueGateway,
  type ExtractSingleTenantJobData,
} from './bullmq-metrics-job-queue.gateway';
import {
  REPORTS_JOB_NAME,
  REPORTS_QUEUE_NAME,
  REPORTS_SCHEDULER_ID,
} from './reports-queue.constants';

@Injectable()
export class ReportsMetricsWorker implements OnModuleInit, OnModuleDestroy {
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly jobQueueGateway: BullMqMetricsJobQueueGateway,
    private readonly extractTenantMetricsUseCase: ExtractTenantMetricsUseCase,
    private readonly logger: StructuredLoggerService,
    @Inject(ALERT_NOTIFIER)
    private readonly alertNotifier: AlertNotifier,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled =
      this.configService.get<string>('REPORTS_SCHEDULER_ENABLED', 'true') !==
      'false';

    if (!enabled) {
      this.logger.logInfra(
        LogLevel.INFO,
        'Background scheduler de métricas de relatórios desativado via env.',
        ReportsMetricsWorker.name,
      );
      return;
    }

    const cronPattern = this.configService.get<string>(
      'REPORTS_REFRESH_CRON',
      '*/15 * * * *',
    );

    this.worker = new Worker(
      REPORTS_QUEUE_NAME,
      async (job: Job) => this.processJob(job),
      {
        connection: this.redisService.bullConnectionOptions,
        concurrency: 2,
      },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.logInfra(
        LogLevel.ERROR,
        `Job de métricas falhou (${job?.name ?? 'unknown'} #${job?.id ?? 'n/a'}): ${error.message}`,
        ReportsMetricsWorker.name,
        {
          jobId: job?.id,
          jobName: job?.name,
          attemptsMade: job?.attemptsMade,
          stack: error.stack,
        },
      );

      void this.alertNotifier.notify({
        severity: AlertSeverity.ERROR,
        title: `Falha no Background Worker de Métricas (${job?.name ?? 'reports'})`,
        message: error.message,
        fingerprint: `worker:reports:${job?.name ?? 'unknown'}:${error.message}`,
        context: ReportsMetricsWorker.name,
        stack: error.stack,
        metadata: {
          jobId: job?.id,
          attemptsMade: job?.attemptsMade,
        },
      });
    });

    try {
      await this.jobQueueGateway.queue.upsertJobScheduler(
        REPORTS_SCHEDULER_ID,
        { pattern: cronPattern },
        {
          name: REPORTS_JOB_NAME.EXTRACT_ALL_TENANTS,
          data: {},
        },
      );

      this.logger.logInfra(
        LogLevel.INFO,
        `Background scheduler de métricas iniciado (cron: "${cronPattern}").`,
        ReportsMetricsWorker.name,
        { queue: REPORTS_QUEUE_NAME, cronPattern },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.ERROR,
        `Falha ao registrar schedule BullMQ de métricas: ${message}`,
        ReportsMetricsWorker.name,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }

  private async processJob(job: Job): Promise<void> {
    const startedAt = Date.now();

    if (job.name === REPORTS_JOB_NAME.EXTRACT_SINGLE_TENANT) {
      const data = job.data as ExtractSingleTenantJobData;
      const result = await this.extractTenantMetricsUseCase.executeForTenant(
        data.tenantId,
      );

      this.logger.logInfra(
        LogLevel.INFO,
        `Métricas do tenant ${data.tenantId} atualizadas em ${Date.now() - startedAt}ms.`,
        ReportsMetricsWorker.name,
        {
          jobId: job.id,
          tenantId: data.tenantId,
          snapshotsGenerated: result.snapshotsGenerated,
          durationMs: Date.now() - startedAt,
        },
      );
      return;
    }

    const result =
      await this.extractTenantMetricsUseCase.executeForAllActiveTenants();

    this.logger.logInfra(
      LogLevel.INFO,
      `Extração agendada concluída: ${result.tenantsProcessed} barbearia(s), ${result.snapshotsGenerated} snapshots em ${Date.now() - startedAt}ms.`,
      ReportsMetricsWorker.name,
      {
        jobId: job.id,
        tenantsProcessed: result.tenantsProcessed,
        snapshotsGenerated: result.snapshotsGenerated,
        durationMs: Date.now() - startedAt,
      },
    );
  }
}
