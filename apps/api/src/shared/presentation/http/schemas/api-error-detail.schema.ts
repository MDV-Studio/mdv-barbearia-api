import { z } from 'zod';
import { validationIssueSchema } from './validation-issue.schema';

export const apiErrorDetailSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.array(validationIssueSchema).optional(),
  correlationId: z.string().optional(),
});

export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;
