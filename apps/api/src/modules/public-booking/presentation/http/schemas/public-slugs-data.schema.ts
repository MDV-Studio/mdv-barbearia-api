import { z } from 'zod';

export const publicSlugsDataSchema = z
  .object({
    slugs: z.array(z.string()),
  })
  .strict();

export type PublicSlugsData = z.infer<typeof publicSlugsDataSchema>;
