import {
  Inject,
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { AlertSeverity, LogLevel } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, type AlertNotifier } from '../../../../shared/domain/ports';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import { ProcessOutboundWhatsappMessageUseCase } from '../../application/use-cases';
import type { WhatsappOutboundJobPayload } from '../../domain/gateways';
import {
  BOOKING_REMINDERS_QUEUE_NAME,
  WHATSAPP_OUTBOUND_QUEUE_NAME,
} from './messaging-queue.constants';

@Injectable()
export class WhatsappOutboundWorker implements OnModuleInit, OnModuleDestroy {
  private outboundWorker: Worker | null = null;
  private remindersWorker: Worker | null = null;

  constructor(
    private readonly redisService: RedisService,
    private readonly processOutboundUseCase: ProcessOutboundWhatsappMessageUseCase,
    private readonly logger: StructuredLoggerService,
    @Inject(ALERT_NOTIFIER)
    private readonly alertNotifier: AlertNotifier,
  ) {}

  onModuleInit(): void {
    const connection = this.redisService.bullConnectionOptions;

    this.outboundWorker = new Worker(
      WHATSAPP_OUTBOUND_QUEUE_NAME,
      async (job: Job<WhatsappOutboundJobPayload>) =>
        this.processOutboundUseCase.execute(job.data),
      { connection, concurrency: 5 },
    );

    this.remindersWorker = new Worker(
      BOOKING_REMINDERS_QUEUE_NAME,
      async (job: Job<WhatsappOutboundJobPayload>) =>
        this.processOutboundUseCase.execute(job.data),
      { connection, concurrency: 3 },
    );

    this.attachFailureHandler(this.outboundWorker, WHATSAPP_OUTBOUND_QUEUE_NAME);
    this.attachFailureHandler(this.remindersWorker, BOOKING_REMINDERS_QUEUE_NAME);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([
      this.outboundWorker?.close(),
      this.remindersWorker?.close(),
    ]);
  }

  private attachFailureHandler(worker: Worker, queueName: string): void {
    worker.on('failed', (job, error) => {
      this.logger.logInfra(
        LogLevel.ERROR,
        `Falha no worker ${queueName} (job #${job?.id ?? 'n/a'}): ${error.message}`,
        WhatsappOutboundWorker.name,
        {
          queue: queueName,
          jobId: job?.id,
          attemptsMade: job?.attemptsMade,
          stack: error.stack,
        },
      );

      if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
        void this.alertNotifier.notify({
          severity: AlertSeverity.ERROR,
          title: `Falha definitiva no envio WhatsApp (${queueName})`,
          message: error.message,
          fingerprint: `worker:${queueName}:${error.message}`,
          context: WhatsappOutboundWorker.name,
          stack: error.stack,
          metadata: {
            jobId: job.id,
            attemptsMade: job.attemptsMade,
          },
        });
      }
    });
  }
}
