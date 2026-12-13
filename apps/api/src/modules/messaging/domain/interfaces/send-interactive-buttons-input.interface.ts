import type { InteractiveButtonOption } from './interactive-button-option.interface';
import type { WhatsappCredentials } from './whatsapp-credentials.interface';

export interface SendInteractiveButtonsInput {
  credentials: WhatsappCredentials;
  phoneE164: string;
  body: string;
  footer?: string;
  buttons: readonly InteractiveButtonOption[];
  idempotencyKey: string;
}
