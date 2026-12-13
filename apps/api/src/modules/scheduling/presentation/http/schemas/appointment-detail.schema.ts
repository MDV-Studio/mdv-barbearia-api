import { z } from 'zod';
import { appointmentSummarySchema } from './appointment-summary.schema';

const uuid = z.string().uuid();
const money = z.number().int().nonnegative();
export const appointmentDetailSchema = appointmentSummarySchema.extend({
  customer: z.object({ id: uuid, name: z.string(), phoneE164: z.string() }).strict().nullable(),
  items: z.array(z.object({
    id: uuid, serviceId: uuid, serviceName: z.string(), durationMin: z.number().int().positive(),
    isExtra: z.boolean(), priceGrossCents: money, priceNetCents: money, discountCents: money,
  }).strict()),
  payments: z.array(z.object({
    id: uuid, method: z.string(), channel: z.string(), status: z.string(),
    reconciliationStatus: z.string(), grossCents: money, paidAt: z.string().datetime().nullable(),
    receiptUrl: z.string().nullable(),
  }).strict()),
  timeline: z.array(z.object({ action: z.string(), occurredAt: z.string().datetime() }).strict()),
  remainingCents: money,
});
