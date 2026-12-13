import { Inject, Injectable } from '@nestjs/common';
import {
  METRICS_JOB_QUEUE,
  type MetricsJobQueueGateway,
} from '../../domain/gateways';

@Injectable()
export class EnqueueMetricsRefreshUseCase {
  constructor(
    @Inject(METRICS_JOB_QUEUE)
    private readonly metricsJobQueue: MetricsJobQueueGateway,
  ) {}

  execute(tenantId: string): Promise<{ jobId: string }> {
    return this.metricsJobQueue.enqueueTenantRefresh(tenantId);
  }
}
