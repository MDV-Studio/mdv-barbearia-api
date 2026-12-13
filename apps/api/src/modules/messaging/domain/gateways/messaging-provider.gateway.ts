import type {
  ParsedWhatsappWebhookPayload,
  SendInteractiveButtonsInput,
  SendInteractiveListInput,
  SendMessageResult,
  SendTemplateMessageInput,
  SendTextMessageInput,
  WhatsappCredentials,
  WhatsappHealthResult,
} from '../interfaces';

export const MESSAGING_PROVIDER = Symbol('MESSAGING_PROVIDER');

export interface MessagingProvider {
  sendTemplateMessage(input: SendTemplateMessageInput): Promise<SendMessageResult>;
  sendTextMessage(input: SendTextMessageInput): Promise<SendMessageResult>;
  sendInteractiveButtons(
    input: SendInteractiveButtonsInput,
  ): Promise<SendMessageResult>;
  sendInteractiveList(
    input: SendInteractiveListInput,
  ): Promise<SendMessageResult>;
  checkAccountHealth(
    credentials: WhatsappCredentials,
  ): Promise<WhatsappHealthResult>;
  verifyWebhookSignature(
    headers: Record<string, string | undefined>,
    rawBody: Buffer,
  ): boolean;
  parseWebhookPayload(payload: unknown): ParsedWhatsappWebhookPayload;
}
