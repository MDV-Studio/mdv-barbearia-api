import { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { customerDataSchema } from './customer-data.schema';

export const customerDetailDataSchema = customerDataSchema.extend({
  appointments: z.array(z.object({
    id: z.string().uuid(),
    professionalId: z.string().uuid(),
    startsAt: z.string().datetime(),
    status: z.nativeEnum(AppointmentStatus),
    financialStatus: z.nativeEnum(AppointmentFinancialStatus),
  }).strict()),
  noShowCount: z.number().int().nonnegative(),
  totalSpentCents: z.number().int().nonnegative(),
  preferredPaymentMethods: z.array(z.string()),
});
