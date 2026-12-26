import type { MessageDeliveryStatus } from '../enums';

export interface ParsedWhatsappInboundMessage {
  phoneNumberId: string;
  waMessageId: string;
  fromPhoneE164: string;
  contactName: string | null;
  text: string | null;
  interactiveId: string | null;
  interactiveTitle: string | null;
  mediaId?: string | null;
  mediaMimeType?: string | null;
  mediaType?: 'image' | 'document' | null;
  receivedAt: Date;
}

export interface ParsedWhatsappStatusUpdate {
  phoneNumberId: string;
  waMessageId: string;
  status: MessageDeliveryStatus;
  errorCode: string | null;
}

export interface ParsedWhatsappWebhookPayload {
  inboundMessages: ParsedWhatsappInboundMessage[];
  statusUpdates: ParsedWhatsappStatusUpdate[];
}
