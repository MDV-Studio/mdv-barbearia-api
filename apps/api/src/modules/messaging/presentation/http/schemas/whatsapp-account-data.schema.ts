import { z } from 'zod';
import { WhatsappAccountStatus } from '../../../domain/enums';

export const whatsappAccountDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  wabaId: z.string(),
  phoneNumberId: z.string(),
  displayPhoneNumber: z.string().nullable(),
  status: z.enum([
    WhatsappAccountStatus.DISCONNECTED,
    WhatsappAccountStatus.CONNECTED,
    WhatsappAccountStatus.ERROR,
  ]),
  botEnabled: z.boolean(),
  lastHealthCheckAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime(),
});

export type WhatsappAccountData = z.infer<typeof whatsappAccountDataSchema>;
