import { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const serviceDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  durationMin: z.number().int(),
  priceCents: z.number().int(),
  prepayDiscountMode: z.enum([
    PrepayDiscountMode.INHERIT,
    PrepayDiscountMode.CUSTOM,
    PrepayDiscountMode.NONE,
  ]),
  prepayDiscountPercent: z.number().nullable(),
  active: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ServiceData = z.infer<typeof serviceDataSchema>;

export const servicesListDataSchema = z.object({
  items: z.array(serviceDataSchema),
  total: z.number().int().nonnegative(),
});

export type ServicesListData = z.infer<typeof servicesListDataSchema>;
