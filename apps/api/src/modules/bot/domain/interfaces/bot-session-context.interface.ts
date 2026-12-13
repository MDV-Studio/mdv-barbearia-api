import type { BotSlotOption } from './bot-slot-option.interface';
import type { BotReplyAction } from './bot-transition-result.interface';

export interface BotSessionContext {
  serviceId?: string;
  serviceName?: string;
  professionalId?: string | null;
  professionalName?: string;
  selectedDate?: string;
  selectedSlotIso?: string;
  selectedSlotLabel?: string;
  selectedProfessionalId?: string;
  quotedTotalCents?: number;
  slots?: BotSlotOption[];
  lastInboundId?: string;
  lastInboundAt?: string;
  lastReplies?: BotReplyAction[];
  invalidAttempts: number;
}
