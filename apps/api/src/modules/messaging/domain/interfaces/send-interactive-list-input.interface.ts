import type { InteractiveListSection } from './interactive-list-section.interface';
import type { WhatsappCredentials } from './whatsapp-credentials.interface';

export interface SendInteractiveListInput {
  credentials: WhatsappCredentials;
  phoneE164: string;
  body: string;
  buttonText: string;
  footer?: string;
  sections: readonly InteractiveListSection[];
  idempotencyKey: string;
}
