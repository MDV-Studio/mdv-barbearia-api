import { z } from 'zod';

export const tenantProfileDataSchema = z.object({
  tenantId: z.string().uuid(),
  description: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postalCode: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  whatsappNumber: z.string().nullable(),
  instagramUrl: z.string().nullable(),
  otherLinks: z.record(z.unknown()).nullable(),
  openingHours: z.record(z.unknown()).nullable(),
  logoUrl: z.string().nullable(),
  coverUrl: z.string().nullable(),
  gallery: z.array(z.string()).nullable(),
  updatedAt: z.string().datetime(),
});

export type TenantProfileData = z.infer<typeof tenantProfileDataSchema>;
