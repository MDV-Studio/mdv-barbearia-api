import { createHash } from 'node:crypto';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type {
  WhatsappInboundDispatchInput,
  WhatsappInboundDispatcher,
} from '../../domain/gateways';
import { WHATSAPP_INBOUND_QUEUE_NAME } from './messaging-queue.constants';

@Injectable()
export class BullMqWhatsappInboundDispatcher
  implements WhatsappInboundDispatcher, OnModuleDestroy
{
  private readonly inboundQueue: Queue;

  constructor(private readonly redisService: RedisService) {
    this.inboundQueue = new Queue(WHATSAPP_INBOUND_QUEUE_NAME, {
      connection: this.redisService.bullConnectionOptions,
      defaultJobOptions: {
        attempts: 6,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }

  async dispatch(input: WhatsappInboundDispatchInput): Promise<void> {
    const message = createHash('sha256').update(`${input.tenantId}:${input.waMessageId}`).digest('hex');
    await this.inboundQueue.add('process-inbound-message', input, {
      jobId: `wa-in-${message}`,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.inboundQueue.close();
  }
}
