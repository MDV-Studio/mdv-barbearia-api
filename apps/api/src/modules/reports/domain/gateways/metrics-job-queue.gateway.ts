export const METRICS_JOB_QUEUE = Symbol('METRICS_JOB_QUEUE');

export interface MetricsJobQueueGateway {
  enqueueTenantRefresh(tenantId: string): Promise<{ jobId: string }>;
}
