import type { MessageLanguageCode } from '../enums';
import type { WhatsappCredentials } from './whatsapp-credentials.interface';

export interface SendTemplateMessageInput {
  credentials: WhatsappCredentials;
  phoneE164: string;
  templateName: string;
  languageCode: MessageLanguageCode;
  variables: string[];
  idempotencyKey: string;
  authenticationCode?: string;
}
