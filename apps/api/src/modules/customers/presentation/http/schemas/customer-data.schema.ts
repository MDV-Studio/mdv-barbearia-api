import { z } from 'zod';

export const customerDataSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  phoneE164: z.string(),
  email: z.string().nullable(),
  birthday: z.string().date().nullable(),
  notes: z.string().nullable(),
  whatsappOptIn: z.boolean(),
  optInAt: z.string().datetime().nullable(),
  optOutAt: z.string().datetime().nullable(),
  optInSource: z.string().nullable(),
}).strict();
