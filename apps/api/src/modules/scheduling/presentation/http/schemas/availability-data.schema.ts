import { z } from 'zod';

export const availabilityDataSchema = z.object({
  date: z.string().date(),
  timezone: z.string(),
  slots: z.array(z.object({
    professionalId: z.string().uuid(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
  }).strict()),
}).strict();
