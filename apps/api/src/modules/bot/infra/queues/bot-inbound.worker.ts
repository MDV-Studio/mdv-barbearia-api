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
import type { WhatsappInboundDispatchInput } from '../../../messaging/domain/gateways';
import { WHATSAPP_INBOUND_QUEUE_NAME } from '../../../messaging/infra/queues/messaging-queue.constants';
import { ProcessBotInboundMessageUseCase } from '../../application/use-cases';

@Injectable()
export class BotInboundWorker implements OnModuleInit, OnModuleDestroy {
  private worker: Worker | null = null;

  constructor(
    private readonly redisService: RedisService,
    private readonly processBotInboundUseCase: ProcessBotInboundMessageUseCase,
    private readonly logger: StructuredLoggerService,
    @Inject(ALERT_NOTIFIER)
    private readonly alertNotifier: AlertNotifier,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(
      WHATSAPP_INBOUND_QUEUE_NAME,
      async (job: Job<WhatsappInboundDispatchInput>) =>
        this.processBotInboundUseCase.execute(job.data),
      {
        connection: this.redisService.bullConnectionOptions,
        concurrency: 5,
      },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.logInfra(
        LogLevel.ERROR,
        `Falha no BotInboundWorker (job #${job?.id ?? 'n/a'}): ${error.message}`,
        BotInboundWorker.name,
        {
          jobId: job?.id,
          attemptsMade: job?.attemptsMade,
          stack: error.stack,
        },
      );

      void this.alertNotifier.notify({
        severity: AlertSeverity.ERROR,
        title: 'Falha no Chatbot WhatsApp (BotInboundWorker)',
        message: error.message,
        fingerprint: `worker:bot:${error.message}`,
        context: BotInboundWorker.name,
        stack: error.stack,
      });
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }
}
