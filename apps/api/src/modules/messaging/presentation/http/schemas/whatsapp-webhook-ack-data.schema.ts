import { z } from 'zod';

export const whatsappWebhookAckDataSchema = z.object({
  received: z.literal(true),
  processedEvents: z.number().int().nonnegative(),
});

export type WhatsappWebhookAckData = z.infer<
  typeof whatsappWebhookAckDataSchema
>;
