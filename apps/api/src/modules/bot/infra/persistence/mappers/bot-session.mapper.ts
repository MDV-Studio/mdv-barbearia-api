import type { BotSession as PrismaBotSession } from '@prisma/client';
import { BotSession } from '../../../domain/entities';
import type { BotHandoffStatus, BotState } from '../../../domain/enums';
import type { BotSessionContext } from '../../../domain/interfaces';

export class BotSessionMapper {
  static toDomain(raw: PrismaBotSession): BotSession {
    const rawContext = (raw.contextJson ?? {}) as Partial<BotSessionContext>;

    return new BotSession({
      id: raw.id,
      tenantId: raw.tenantId,
      phoneE164: raw.phoneE164,
      customerId: raw.customerId,
      state: raw.state as BotState,
      context: {
        serviceId: rawContext.serviceId,
        serviceName: rawContext.serviceName,
        professionalId: rawContext.professionalId,
        professionalName: rawContext.professionalName,
        selectedDate: rawContext.selectedDate,
        selectedSlotIso: rawContext.selectedSlotIso,
        selectedSlotLabel: rawContext.selectedSlotLabel,
        selectedProfessionalId: rawContext.selectedProfessionalId,
        quotedTotalCents: rawContext.quotedTotalCents,
        slots: rawContext.slots,
        lastInboundId: rawContext.lastInboundId,
        lastInboundAt: rawContext.lastInboundAt,
        lastReplies: rawContext.lastReplies,
        invalidAttempts: Number(rawContext.invalidAttempts ?? 0),
      },
      handoffStatus: raw.handoffStatus as BotHandoffStatus,
      handoffRequestedAt: raw.handoffRequestedAt,
      handoffResolvedByUserId: raw.handoffResolvedByUserId,
      lastInteractionAt: raw.lastInteractionAt,
      expiresAt: raw.expiresAt,
    });
  }
}
