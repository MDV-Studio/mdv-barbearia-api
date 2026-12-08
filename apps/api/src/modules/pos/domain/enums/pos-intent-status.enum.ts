export const PosIntentStatus = {
  SENT_TO_TERMINAL: 'sent_to_terminal',
  PROCESSING: 'processing',
} as const;

export type PosIntentStatus =
  (typeof PosIntentStatus)[keyof typeof PosIntentStatus];
