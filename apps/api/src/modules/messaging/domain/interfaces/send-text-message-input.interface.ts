import type { WhatsappCredentials } from './whatsapp-credentials.interface';

export interface SendTextMessageInput {
  credentials: WhatsappCredentials;
  phoneE164: string;
  body: string;
  idempotencyKey: string;
}
