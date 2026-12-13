export const MessageDirection = {
  OUTBOUND: 'outbound',
  INBOUND: 'inbound',
} as const;

export type MessageDirection =
  (typeof MessageDirection)[keyof typeof MessageDirection];
