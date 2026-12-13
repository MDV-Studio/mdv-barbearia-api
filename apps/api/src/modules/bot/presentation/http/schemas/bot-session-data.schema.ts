import { z } from 'zod';
import { BotHandoffStatus } from '../../../domain/enums';

export const botSessionDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  phoneE164: z.string(),
  customerId: z.string().uuid().nullable(),
  state: z.string(),
  handoffStatus: z.enum([
    BotHandoffStatus.BOT,
    BotHandoffStatus.HUMAN_HANDOFF,
  ]),
  handoffRequestedAt: z.string().datetime().nullable(),
  handoffResolvedByUserId: z.string().uuid().nullable(),
  lastInteractionAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});

export type BotSessionData = z.infer<typeof botSessionDataSchema>;

export const botHandoffsListDataSchema = z.object({
  items: z.array(botSessionDataSchema),
  total: z.number().int().nonnegative(),
});

export type BotHandoffsListData = z.infer<typeof botHandoffsListDataSchema>;
