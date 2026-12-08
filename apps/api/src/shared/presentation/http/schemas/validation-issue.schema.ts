import { z } from 'zod';

export const validationIssueSchema = z.object({
  path: z.string(),
  message: z.string(),
  code: z.string(),
});
