import { z } from 'zod';

export const metricsRefreshQueuedDataSchema = z.object({
  jobId: z.string(),
  queued: z.literal(true),
});

export type MetricsRefreshQueuedData = z.infer<
  typeof metricsRefreshQueuedDataSchema
>;
