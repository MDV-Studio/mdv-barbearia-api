export const WhatsappAccountStatus = {
  DISCONNECTED: 'disconnected',
  CONNECTED: 'connected',
  ERROR: 'error',
} as const;

export type WhatsappAccountStatus =
  (typeof WhatsappAccountStatus)[keyof typeof WhatsappAccountStatus];
