import { PaymentMethod, PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

const uuid = z.string().uuid();
const nullableText = z.string().nullable();

export const storefrontDataSchema = z.object({
  tenant: z.object({ id: uuid, name: z.string(), slug: z.string(), timezone: z.string() }).strict(),
  profile: z.object({
    description: nullableText, address: nullableText, city: nullableText, state: nullableText,
    postalCode: nullableText, latitude: z.number().nullable(), longitude: z.number().nullable(),
    whatsappNumber: nullableText, instagramUrl: nullableText, openingHours: z.unknown(),
    logoUrl: nullableText, coverUrl: nullableText, gallery: z.unknown(),
  }).strict().nullable().transform((profile) => profile && ({
    ...profile, openingHours: profile.openingHours ?? null, gallery: profile.gallery ?? null,
  })),
  discountBanner: z.object({
    enabled: z.boolean(), maxPercent: z.number().nonnegative(), eligibleMethods: z.array(z.nativeEnum(PaymentMethod)),
  }).strict(),
  settings: z.object({
    holdMinutes: z.number().int().positive(),
    maxAdvanceDays: z.number().int().positive(),
    minNoticeMinutes: z.number().int().nonnegative(),
    cancelDeadlineHours: z.number().int().nonnegative(),
  }).strict(),
  services: z.array(z.object({
    id: uuid, name: z.string(), description: nullableText, category: nullableText,
    durationMin: z.number().int().positive(), priceCents: z.number().int().nonnegative(),
    prepayDiscountMode: z.nativeEnum(PrepayDiscountMode), effectivePrepayDiscountPercent: z.number().nonnegative(),
  }).strict()),
  professionals: z.array(z.object({
    id: uuid, name: z.string(), bio: nullableText, photoUrl: nullableText, serviceIds: z.array(uuid),
  }).strict()),
}).strict();
