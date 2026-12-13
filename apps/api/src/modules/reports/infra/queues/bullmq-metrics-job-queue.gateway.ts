import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { MetricsJobQueueGateway } from '../../domain/gateways';
import {
  REPORTS_JOB_NAME,
  REPORTS_QUEUE_NAME,
} from './reports-queue.constants';

export interface ExtractSingleTenantJobData {
  tenantId: string;
}

@Injectable()
export class BullMqMetricsJobQueueGateway
  implements MetricsJobQueueGateway, OnModuleDestroy
{
  private readonly queueInstance: Queue;

  constructor(private readonly redisService: RedisService) {
    this.queueInstance = new Queue(REPORTS_QUEUE_NAME, {
      connection: this.redisService.bullConnectionOptions,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    });
  }

  get queue(): Queue {
    return this.queueInstance;
  }

  async enqueueTenantRefresh(tenantId: string): Promise<{ jobId: string }> {
    const job = await this.queueInstance.add(
      REPORTS_JOB_NAME.EXTRACT_SINGLE_TENANT,
      { tenantId } satisfies ExtractSingleTenantJobData,
    );

    return {
      jobId: String(job.id ?? ''),
    };
  }

  async onModuleDestroy(): Promise<void> {
    await this.queueInstance.close();
  }
}
