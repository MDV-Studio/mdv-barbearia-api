import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { AlertSeverity, LogLevel } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, type AlertNotifier } from '../../../../shared/domain/ports';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import { ExpireHoldUseCase } from '../../application/use-cases/expire-hold.use-case';
import { RecoverExpiredHoldsUseCase } from '../../application/use-cases/recover-expired-holds.use-case';
import type { HoldScheduler } from '../../domain/gateways/hold-scheduler.gateway';
import type { ExpireHoldJob } from '../../domain/interfaces/expire-hold-job.interface';

const QUEUE_NAME = 'scheduling-holds';
const EXPIRE_HOLD = 'expire-hold';
const RECOVER_HOLDS = 'recover-expired-holds';
const HOLDS_DLQ = 'scheduling-holds-dlq';

@Injectable()
export class ExpireHoldWorker implements HoldScheduler, OnModuleInit, OnModuleDestroy {
  private queue?: Queue;
  private worker?: Worker;
  private deadLetterQueue?: Queue;

  constructor(
    private readonly redis: RedisService,
    private readonly expireHold: ExpireHoldUseCase,
    private readonly recover: RecoverExpiredHoldsUseCase,
    private readonly logger: StructuredLoggerService,
    @Inject(ALERT_NOTIFIER) private readonly alerts: AlertNotifier,
  ) {}

  async onModuleInit() {
    const connection = this.redis.bullConnectionOptions;
    this.queue = new Queue(QUEUE_NAME, { connection });
    this.deadLetterQueue = new Queue(HOLDS_DLQ, { connection });
    this.worker = new Worker(QUEUE_NAME, async (job) => {
      if (job.name === RECOVER_HOLDS) {
        await this.recover.execute();
      } else if (job.name === EXPIRE_HOLD) {
        await this.expireHold.execute(job.data as ExpireHoldJob);
      }
    }, { connection });

    this.worker.on('error', (error) => {
      this.logger.logInfra(LogLevel.ERROR, error.message, ExpireHoldWorker.name);
    });
    this.worker.on('failed', (job, error) => {
      if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) {
        return;
      }
      void this.deadLetterQueue?.add(job.name, job.data).catch((failure: Error) => {
        this.logger.logInfra(LogLevel.ERROR, failure.message, ExpireHoldWorker.name);
      });
      void this.alerts.notify({
        severity: AlertSeverity.ERROR,
        title: 'Falha ao expirar reserva temporária',
        message: error.message,
        fingerprint: `worker:scheduling:${job.name}:${error.message}`,
        context: ExpireHoldWorker.name,
      });
    });

    await this.queue.upsertJobScheduler(RECOVER_HOLDS, { every: 60_000 }, {
      name: RECOVER_HOLDS,
      data: {},
      opts: { attempts: 3, backoff: { type: 'exponential', delay: 1_000 }, removeOnComplete: true, removeOnFail: 100 },
    });
  }

  async schedule(job: ExpireHoldJob, expiresAt: Date) {
    try {
      if (!this.queue) {
        throw new Error('Fila de expiração indisponível.');
      }
      await this.queue.add(EXPIRE_HOLD, job, {
        jobId: `expire-hold-${job.appointmentId}`,
        delay: Math.max(0, expiresAt.getTime() - Date.now()),
        attempts: 5,
        backoff: { type: 'exponential', delay: 1_000 },
        removeOnComplete: true,
        removeOnFail: 100,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(LogLevel.ERROR, message, ExpireHoldWorker.name);
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
    await this.deadLetterQueue?.close();
  }
}
