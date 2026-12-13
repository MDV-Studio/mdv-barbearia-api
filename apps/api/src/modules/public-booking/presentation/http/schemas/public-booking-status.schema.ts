import { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const publicBookingStatusSchema = z.object({
  appointmentId: z.string().uuid(),
  status: z.nativeEnum(AppointmentStatus),
  financialStatus: z.nativeEnum(AppointmentFinancialStatus),
  holdExpiresAt: z.string().datetime().nullable(),
}).strict();
