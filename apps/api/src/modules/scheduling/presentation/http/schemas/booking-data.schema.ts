import { AppointmentFinancialStatus, AppointmentStatus, DiscountSkippedReason } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

const money = z.number().int().nonnegative();
export const bookingDataSchema = z.object({
  id: z.string().uuid(),
  professionalId: z.string().uuid(),
  customerId: z.string().uuid().nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  status: z.nativeEnum(AppointmentStatus),
  financialStatus: z.nativeEnum(AppointmentFinancialStatus),
  totalGrossCents: money,
  totalDiscountCents: money,
  totalNetCents: money,
  paidTotalCents: money,
  holdExpiresAt: z.string().datetime().nullable(),
  items: z.array(z.object({
    serviceId: z.string().uuid(),
    serviceName: z.string(),
    durationMin: z.number().int().positive(),
    isExtra: z.boolean(),
    priceGrossCents: money,
    promotionId: z.string().uuid().nullable(),
    priceAfterPromoCents: money,
    discountPercent: z.number().nonnegative(),
    discountCents: money,
    priceNetCents: money,
    discountSkippedReason: z.nativeEnum(DiscountSkippedReason).nullable(),
  }).strict()),
}).strict();
