import type { BotSlotOption } from './bot-slot-option.interface';

export interface BotBookingResult {
  slots?: BotSlotOption[];
  quoteCents?: number;
  confirmed?: { id: string; customerId: string; totalNetCents: number };
  needsName?: boolean;
}
