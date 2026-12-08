import { z, type ZodTypeAny } from 'zod';

export function createApiSuccessResponseSchema<TDataSchema extends ZodTypeAny>(
  dataSchema: TDataSchema,
) {
  return z.object({
    status: z.number().int().min(100).max(599),
    data: dataSchema,
    message: z.string(),
  });
}
