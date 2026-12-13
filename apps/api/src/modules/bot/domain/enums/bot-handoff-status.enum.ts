export const BotHandoffStatus = {
  BOT: 'bot',
  HUMAN_HANDOFF: 'human_handoff',
} as const;

export type BotHandoffStatus =
  (typeof BotHandoffStatus)[keyof typeof BotHandoffStatus];
