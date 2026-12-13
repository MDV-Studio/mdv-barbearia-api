import { z } from 'zod';
import { publicBookingStatusSchema } from './public-booking-status.schema';

export const publicBookingCreatedSchema = publicBookingStatusSchema.extend({
  totalNetCents: z.number().int().nonnegative(),
  statusToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
