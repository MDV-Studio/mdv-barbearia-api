import type { MessageLanguageCode } from '../enums';

export interface SendTemplateMessageInput {
  phoneE164: string;
  templateName: string;
  languageCode: MessageLanguageCode;
  variables: string[];
  idempotencyKey: string;
}
