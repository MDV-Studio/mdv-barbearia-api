import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { z } from 'zod';
import { AlertSeverity } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, SECRETS_CIPHER, type AlertNotifier, type SecretsCipher } from '../../../../shared/domain/ports';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import { DeliverPasswordResetUseCase } from '../../application/use-cases/deliver-password-reset.use-case';
import { PASSWORD_RESET_MAILER, type PasswordResetMailer } from '../../domain/gateways/password-reset-mailer.gateway';
import type { PasswordResetQueue } from '../../domain/gateways/password-reset-queue.gateway';
import type { PasswordResetJob } from '../../domain/interfaces/password-reset-job.interface';

const QUEUE_NAME = 'staff-password-reset';
const jobSchema = z.object({
  tenantSlug: z.string(),
  email: z.string().email(),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.string().datetime(),
}).strict();

@Injectable()
export class BullMqPasswordResetQueueGateway implements PasswordResetQueue, OnModuleInit, OnModuleDestroy {
  private queue?: Queue<{ encrypted: string }>;
  private worker?: Worker<{ encrypted: string }>;

  constructor(
    private readonly redis: RedisService,
    private readonly deliver: DeliverPasswordResetUseCase,
    @Inject(SECRETS_CIPHER) private readonly cipher: SecretsCipher,
    @Inject(PASSWORD_RESET_MAILER) private readonly mailer: PasswordResetMailer,
    @Inject(ALERT_NOTIFIER) private readonly alerts: AlertNotifier,
  ) {}

  onModuleInit() {
    if (!this.mailer.isConfigured()) {
      return;
    }

    const connection = this.redis.bullConnectionOptions;
    this.queue = new Queue(QUEUE_NAME, { connection });
    this.worker = new Worker(QUEUE_NAME, async (job) => {
      const payload = jobSchema.parse(JSON.parse(this.cipher.decrypt(job.data.encrypted)));
      await this.deliver.execute(payload);
    }, { connection, concurrency: 2 });

    this.worker.on('error', () => this.alert('A fila de recuperação de senha apresentou um erro.'));
    this.worker.on('failed', (job) => {
      if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
        this.alert('O e-mail de recuperação não pôde ser entregue após as tentativas configuradas.');
      }
    });
  }

  async enqueue(job: PasswordResetJob) {
    if (!this.queue) {
      return;
    }

    await this.queue.add('send-password-reset', { encrypted: this.cipher.encrypt(JSON.stringify(job)) }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: true,
      removeOnFail: true,
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  private alert(message: string) {
    void this.alerts.notify({
      severity: AlertSeverity.ERROR,
      title: 'Falha na recuperação de senha',
      message,
      fingerprint: `${QUEUE_NAME}:${message}`,
      context: BullMqPasswordResetQueueGateway.name,
    }).catch(() => undefined);
  }
}
