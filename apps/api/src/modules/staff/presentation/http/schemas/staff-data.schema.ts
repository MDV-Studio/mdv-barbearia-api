import { z } from 'zod';

export const professionalDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  bio: z.string().nullable(),
  photoUrl: z.string().nullable(),
  active: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ProfessionalData = z.infer<typeof professionalDataSchema>;

export const professionalsListDataSchema = z.object({
  items: z.array(professionalDataSchema),
  total: z.number().int().nonnegative(),
});

export type ProfessionalsListData = z.infer<typeof professionalsListDataSchema>;

export const professionalServicesListDataSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      professionalId: z.string().uuid(),
      serviceId: z.string().uuid(),
      durationOverrideMin: z.number().int().nullable(),
      priceOverrideCents: z.number().int().nullable(),
    }),
  ),
  total: z.number().int().nonnegative(),
});

export type ProfessionalServicesListData = z.infer<
  typeof professionalServicesListDataSchema
>;

export const workingHoursListDataSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      professionalId: z.string().uuid(),
      weekday: z.number().int(),
      startTime: z.string(),
      endTime: z.string(),
      breakStart: z.string().nullable(),
      breakEnd: z.string().nullable(),
    }),
  ),
  total: z.number().int().nonnegative(),
});

export type WorkingHoursListData = z.infer<typeof workingHoursListDataSchema>;

export const timeOffDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  professionalId: z.string().uuid(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  reason: z.string().nullable(),
  createdAt: z.string().datetime(),
});

export type TimeOffData = z.infer<typeof timeOffDataSchema>;

export const timeOffsListDataSchema = z.object({
  items: z.array(timeOffDataSchema),
  total: z.number().int().nonnegative(),
});

export type TimeOffsListData = z.infer<typeof timeOffsListDataSchema>;

export const timeOffDeletedDataSchema = z.object({
  deleted: z.literal(true),
});

export type TimeOffDeletedData = z.infer<typeof timeOffDeletedDataSchema>;
