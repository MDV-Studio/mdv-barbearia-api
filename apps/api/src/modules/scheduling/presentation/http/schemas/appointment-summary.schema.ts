import { AppointmentFinancialStatus, AppointmentSource, AppointmentStatus } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const appointmentSummarySchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid().nullable(),
  professionalId: z.string().uuid(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  status: z.nativeEnum(AppointmentStatus),
  financialStatus: z.nativeEnum(AppointmentFinancialStatus),
  source: z.nativeEnum(AppointmentSource),
  totalNetCents: z.number().int().nonnegative(),
  paidTotalCents: z.number().int().nonnegative(),
}).strict();
