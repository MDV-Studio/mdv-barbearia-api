import { z } from 'zod';
import { WhatsappAccountStatus } from '../../../domain/enums';

export const whatsappStatusDataSchema = z.object({
  configured: z.boolean(),
  status: z.enum([
    WhatsappAccountStatus.DISCONNECTED,
    WhatsappAccountStatus.CONNECTED,
    WhatsappAccountStatus.ERROR,
  ]),
  wabaId: z.string().nullable(),
  phoneNumberId: z.string().nullable(),
  displayPhoneNumber: z.string().nullable(),
  botEnabled: z.boolean(),
  approvedTemplatesCount: z.number().int().nonnegative(),
  recentFailuresLast24h: z.number().int().nonnegative(),
  lastHealthCheckAt: z.string().datetime().nullable(),
});

export type WhatsappStatusData = z.infer<typeof whatsappStatusDataSchema>;
