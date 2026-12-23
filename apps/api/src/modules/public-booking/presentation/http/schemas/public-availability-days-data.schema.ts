import { z } from 'zod';

export const publicAvailabilityDaysDataSchema = z
  .object({
    days: z.array(
      z
        .object({
          date: z.string().date(),
          hasSlots: z.boolean(),
        })
        .strict(),
    ),
  })
  .strict();

export type PublicAvailabilityDaysData = z.infer<
  typeof publicAvailabilityDaysDataSchema
>;
