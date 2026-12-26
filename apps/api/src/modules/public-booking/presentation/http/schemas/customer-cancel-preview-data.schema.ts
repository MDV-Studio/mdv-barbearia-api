import { z } from 'zod';

export const customerCancelPreviewDataSchema = z
  .object({
    allowed: z.boolean(),
    policyText: z.string(),
    refundCents: z.number().int().nonnegative(),
    cancelDeadlineHours: z.number().int().nonnegative(),
  })
  .strict();

export type CustomerCancelPreviewData = z.infer<
  typeof customerCancelPreviewDataSchema
>;
