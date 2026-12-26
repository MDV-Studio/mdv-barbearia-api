import { PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { publicBookingStatusSchema } from './public-booking-status.schema';

const onlineBookingPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  provider: z.string(),
  providerPaymentId: z.string(),
  method: z.enum([PaymentMethod.PIX, PaymentMethod.CREDIT_CARD]),
  qrCode: z.string().nullable(),
  qrCodeBase64: z.string().nullable(),
  checkoutUrl: z.string().nullable(),
  expiresAt: z.string().datetime(),
  isSandbox: z.boolean(),
});

export const publicBookingCreatedSchema = publicBookingStatusSchema.extend({
  totalNetCents: z.number().int().nonnegative(),
  statusToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  payment: onlineBookingPaymentSchema.nullable().optional().default(null),
});
