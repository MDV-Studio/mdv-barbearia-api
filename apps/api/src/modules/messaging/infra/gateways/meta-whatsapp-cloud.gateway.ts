import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessageDeliveryStatus } from '../../domain/enums';
import type { MessagingProvider } from '../../domain/gateways';
import type {
  ParsedWhatsappInboundMessage,
  ParsedWhatsappStatusUpdate,
  ParsedWhatsappWebhookPayload,
  SendInteractiveButtonsInput,
  SendInteractiveListInput,
  SendMessageResult,
  SendTemplateMessageInput,
  SendTextMessageInput,
  WhatsappCredentials,
  WhatsappHealthResult,
} from '../../domain/interfaces';

interface MetaMessagesResponse {
  messages?: Array<{ id?: string }>;
  error?: { message?: string; code?: number };
}

@Injectable()
export class MetaWhatsAppCloudGateway implements MessagingProvider {
  private readonly apiVersion: string;
  private readonly appSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.apiVersion = this.configService.get<string>(
      'WHATSAPP_API_VERSION',
      'v21.0',
    );
    this.appSecret = this.configService.get<string>('WHATSAPP_APP_SECRET', '');
  }

  async sendTemplateMessage(
    input: SendTemplateMessageInput,
  ): Promise<SendMessageResult> {
    const variables = input.authenticationCode ? [input.authenticationCode] : input.variables;
    const components = [
      ...(variables.length ? [{
        type: 'body',
        parameters: variables.map((text) => ({ type: 'text', text })),
      }] : []),
      ...(input.authenticationCode ? [{
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: input.authenticationCode }],
      }] : []),
    ];

    return this.postMessage(input.credentials, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: this.normalizeRecipientPhone(input.phoneE164),
      type: 'template',
      template: {
        name: input.templateName,
        language: { code: input.languageCode },
        components,
      },
    }, Boolean(input.authenticationCode));
  }

  async sendTextMessage(
    input: SendTextMessageInput,
  ): Promise<SendMessageResult> {
    return this.postMessage(input.credentials, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: this.normalizeRecipientPhone(input.phoneE164),
      type: 'text',
      text: {
        preview_url: false,
        body: input.body,
      },
    });
  }

  async sendInteractiveButtons(
    input: SendInteractiveButtonsInput,
  ): Promise<SendMessageResult> {
    return this.postMessage(input.credentials, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: this.normalizeRecipientPhone(input.phoneE164),
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: input.body },
        ...(input.footer ? { footer: { text: input.footer } } : {}),
        action: {
          buttons: input.buttons.slice(0, 3).map((button) => ({
            type: 'reply',
            reply: {
              id: button.id,
              title: button.title.slice(0, 20),
            },
          })),
        },
      },
    });
  }

  async sendInteractiveList(
    input: SendInteractiveListInput,
  ): Promise<SendMessageResult> {
    return this.postMessage(input.credentials, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: this.normalizeRecipientPhone(input.phoneE164),
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: input.body },
        ...(input.footer ? { footer: { text: input.footer } } : {}),
        action: {
          button: input.buttonText.slice(0, 20),
          sections: input.sections.map((section) => ({
            title: section.title.slice(0, 24),
            rows: section.rows.slice(0, 10).map((row) => ({
              id: row.id,
              title: row.title.slice(0, 24),
              ...(row.description
                ? { description: row.description.slice(0, 72) }
                : {}),
            })),
          })),
        },
      },
    });
  }

  async checkAccountHealth(
    credentials: WhatsappCredentials,
  ): Promise<WhatsappHealthResult> {
    try {
      const url = `https://graph.facebook.com/${this.apiVersion}/${encodeURIComponent(credentials.phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        return {
          healthy: false,
          displayPhoneNumber: null,
          verifiedName: null,
          qualityRating: null,
        };
      }

      const data = (await response.json()) as {
        display_phone_number?: string;
        verified_name?: string;
        quality_rating?: string;
      };

      return {
        healthy: true,
        displayPhoneNumber: data.display_phone_number ?? null,
        verifiedName: data.verified_name ?? null,
        qualityRating: data.quality_rating ?? null,
      };
    } catch {
      return {
        healthy: false,
        displayPhoneNumber: null,
        verifiedName: null,
        qualityRating: null,
      };
    }
  }

  verifyWebhookSignature(
    headers: Record<string, string | undefined>,
    rawBody: Buffer,
  ): boolean {
    if (!this.appSecret) {
      return false;
    }

    const signatureHeader =
      headers['x-hub-signature-256'] ?? headers['X-Hub-Signature-256'];

    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
      return false;
    }

    const receivedHex = signatureHeader.slice('sha256='.length);
    const expectedHex = createHmac('sha256', this.appSecret)
      .update(rawBody)
      .digest('hex');

    const receivedBuffer = Buffer.from(receivedHex, 'hex');
    const expectedBuffer = Buffer.from(expectedHex, 'hex');

    if (receivedBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(receivedBuffer, expectedBuffer);
  }

  parseWebhookPayload(payload: unknown): ParsedWhatsappWebhookPayload {
    const inboundMessages: ParsedWhatsappInboundMessage[] = [];
    const statusUpdates: ParsedWhatsappStatusUpdate[] = [];

    if (!payload || typeof payload !== 'object') {
      return { inboundMessages, statusUpdates };
    }

    const entries = (payload as { entry?: unknown[] }).entry;
    if (!Array.isArray(entries)) {
      return { inboundMessages, statusUpdates };
    }

    for (const entry of entries) {
      const changes = (entry as { changes?: unknown[] }).changes;
      if (!Array.isArray(changes)) {
        continue;
      }

      for (const change of changes) {
        const value = (change as { value?: Record<string, unknown> }).value;
        if (!value || typeof value !== 'object') {
          continue;
        }

        const metadata = value.metadata as
          | { phone_number_id?: string }
          | undefined;
        const phoneNumberId = metadata?.phone_number_id;
        if (!phoneNumberId) {
          continue;
        }

        const contacts = Array.isArray(value.contacts)
          ? (value.contacts as Array<{
              wa_id?: string;
              profile?: { name?: string };
            }>)
          : [];
        const contactNameByWaId = new Map<string, string>();
        for (const contact of contacts) {
          if (contact.wa_id && contact.profile?.name) {
            contactNameByWaId.set(contact.wa_id, contact.profile.name);
          }
        }

        if (Array.isArray(value.messages)) {
          for (const rawMessage of value.messages as Array<
            Record<string, unknown>
          >) {
            const waMessageId = String(rawMessage.id ?? '');
            const fromRaw = String(rawMessage.from ?? '');
            if (!waMessageId || !fromRaw) {
              continue;
            }

            const fromPhoneE164 = fromRaw.startsWith('+')
              ? fromRaw
              : `+${fromRaw}`;
            const textObj = rawMessage.text as { body?: string } | undefined;
            const imageObj = rawMessage.image as
              | { id?: string; mime_type?: string; caption?: string }
              | undefined;
            const interactive = rawMessage.interactive as
              | {
                  button_reply?: { id?: string; title?: string };
                  list_reply?: { id?: string; title?: string };
                }
              | undefined;
            const reply =
              interactive?.button_reply ?? interactive?.list_reply;
            const timestampSec = Number(rawMessage.timestamp ?? 0);

            inboundMessages.push({
              phoneNumberId,
              waMessageId,
              fromPhoneE164,
              contactName: contactNameByWaId.get(fromRaw) ?? null,
              text: textObj?.body ?? imageObj?.caption ?? null,
              interactiveId: reply?.id ?? null,
              interactiveTitle: reply?.title ?? null,
              mediaId: imageObj?.id ?? null,
              mediaMimeType: imageObj?.mime_type ?? null,
              mediaType: imageObj?.id ? 'image' : null,
              receivedAt:
                timestampSec > 0 ? new Date(timestampSec * 1000) : new Date(),
            });
          }
        }

        if (Array.isArray(value.statuses)) {
          for (const rawStatus of value.statuses as Array<
            Record<string, unknown>
          >) {
            const waMessageId = String(rawStatus.id ?? '');
            const mappedStatus = this.mapMetaStatus(
              String(rawStatus.status ?? ''),
            );
            if (!waMessageId || !mappedStatus) {
              continue;
            }

            const errors = Array.isArray(rawStatus.errors)
              ? (rawStatus.errors as Array<{ code?: number | string }>)
              : [];
            const errorCode =
              errors.length > 0 && errors[0].code !== undefined
                ? String(errors[0].code)
                : null;

            statusUpdates.push({
              phoneNumberId,
              waMessageId,
              status: mappedStatus,
              errorCode,
            });
          }
        }
      }
    }

    return { inboundMessages, statusUpdates };
  }

  private async postMessage(
    credentials: WhatsappCredentials,
    body: Record<string, unknown>,
    sanitizeError = false,
  ): Promise<SendMessageResult> {
    const url = `https://graph.facebook.com/${this.apiVersion}/${encodeURIComponent(credentials.phoneNumberId)}/messages`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${credentials.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });

    const data = (await response.json()) as MetaMessagesResponse;

    if (!response.ok || !data.messages?.[0]?.id) {
      const reason = sanitizeError ? `HTTP ${response.status}` : data.error?.message ?? `HTTP ${response.status}`;
      throw new Error(`Meta WhatsApp API error: ${reason}`);
    }

    return {
      waMessageId: data.messages[0].id,
    };
  }

  private normalizeRecipientPhone(phoneE164: string): string {
    return phoneE164.replace(/[^\d]/g, '');
  }

  private mapMetaStatus(status: string): MessageDeliveryStatus | null {
    switch (status) {
      case 'sent':
        return MessageDeliveryStatus.SENT;
      case 'delivered':
        return MessageDeliveryStatus.DELIVERED;
      case 'read':
        return MessageDeliveryStatus.READ;
      case 'failed':
        return MessageDeliveryStatus.FAILED;
      default:
        return null;
    }
  }
}
