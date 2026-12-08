import type { SendMessageResult, SendTemplateMessageInput } from '../interfaces';

export const MESSAGING_PROVIDER = Symbol('MESSAGING_PROVIDER');

/**
 * Porta (Gateway) para envio de mensagens transacionais (WhatsApp Cloud API oficial).
 */
export interface MessagingProvider {
  sendTemplateMessage(input: SendTemplateMessageInput): Promise<SendMessageResult>;
  verifyWebhookSignature(headers: Record<string, string | undefined>, rawBody: Buffer): boolean;
}
