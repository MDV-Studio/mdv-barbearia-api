export interface SendTemplateMessageInput {
  phoneE164: string;
  templateName: string;
  languageCode: 'pt_BR';
  variables: string[];
  idempotencyKey: string;
}

export interface SendMessageResult {
  waMessageId: string;
}

/**
 * Interface de mensageria oficial (WhatsApp Cloud API da Meta — D6 / RN17).
 */
export interface MessagingProvider {
  sendTemplateMessage(input: SendTemplateMessageInput): Promise<SendMessageResult>;
  verifyWebhookSignature(headers: Record<string, string | undefined>, rawBody: Buffer): boolean;
}
