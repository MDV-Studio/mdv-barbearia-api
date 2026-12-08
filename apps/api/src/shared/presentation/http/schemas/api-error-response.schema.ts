import { z } from 'zod';
import { apiErrorDetailSchema } from './api-error-detail.schema';

export const apiErrorResponseSchema = z.object({
  status: z.number().int().min(400).max(599),
  data: z.null(),
  error: apiErrorDetailSchema,
});

export type ApiErrorResponseContract = z.infer<typeof apiErrorResponseSchema>;
