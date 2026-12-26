import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UnauthorizedError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import {
  MessageDeliveryStatus,
  MessageDirection,
  MessageType,
} from '../../domain/enums';
import {
  MESSAGING_PROVIDER,
  WHATSAPP_INBOUND_DISPATCHER,
  WHATSAPP_OUTBOUND_QUEUE,
  type MessagingProvider,
  type WhatsappInboundDispatcher,
  type WhatsappOutboundQueueGateway,
} from '../../domain/gateways';
import {
  CUSTOMER_OPT_OUT_REPOSITORY,
  MESSAGE_LOG_REPOSITORY,
  WEBHOOK_EVENT_REPOSITORY,
  WHATSAPP_ACCOUNT_REPOSITORY,
  type CustomerOptOutRepository,
  type MessageLogRepository,
  type WebhookEventRepository,
  type WhatsappAccountRepository,
} from '../../domain/repositories';
import { isOptOutMessage } from '../../domain/services/opt-out-detector';

@Injectable()
export class HandleWhatsappWebhookUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(MESSAGING_PROVIDER)
    private readonly messagingProvider: MessagingProvider,
    @Inject(WHATSAPP_ACCOUNT_REPOSITORY)
    private readonly accountRepository: WhatsappAccountRepository,
    @Inject(WEBHOOK_EVENT_REPOSITORY)
    private readonly webhookEventRepository: WebhookEventRepository,
    @Inject(MESSAGE_LOG_REPOSITORY)
    private readonly messageLogRepository: MessageLogRepository,
    @Inject(CUSTOMER_OPT_OUT_REPOSITORY)
    private readonly customerOptOutRepository: CustomerOptOutRepository,
    @Inject(WHATSAPP_INBOUND_DISPATCHER)
    private readonly inboundDispatcher: WhatsappInboundDispatcher,
    @Inject(WHATSAPP_OUTBOUND_QUEUE)
    private readonly outboundQueue: WhatsappOutboundQueueGateway,
    @Optional()
    private readonly eventEmitter?: EventEmitter2,
  ) {}

  async execute(
    headers: Record<string, string | undefined>,
    rawBody: Buffer,
    payload: unknown,
  ): Promise<{ processedEvents: number }> {
    const signatureValid = this.messagingProvider.verifyWebhookSignature(
      headers,
      rawBody,
    );

    if (!signatureValid) {
      throw new UnauthorizedError('Assinatura do webhook WhatsApp inválida.');
    }

    const parsed = this.messagingProvider.parseWebhookPayload(payload);
    let processedEvents = 0;

    for (const statusUpdate of parsed.statusUpdates) {
      const eventId = `status:${statusUpdate.waMessageId}:${statusUpdate.status}`;
      const isNew = await this.webhookEventRepository.tryRegister(
        'whatsapp',
        eventId,
        statusUpdate,
      );
      if (!isNew) {
        continue;
      }

      const account = await this.accountRepository.findByPhoneNumberId(
        statusUpdate.phoneNumberId,
      );
      if (account) {
        await this.unitOfWork.runInTenantTransaction(account.tenantId, () =>
          this.messageLogRepository.updateDeliveryStatus(
            statusUpdate.waMessageId,
            statusUpdate.status,
            statusUpdate.errorCode,
          ),
        );
      }

      await this.webhookEventRepository.markProcessed('whatsapp', eventId);
      processedEvents += 1;
    }

    for (const inbound of parsed.inboundMessages) {
      const eventId = `inbound:${inbound.waMessageId}`;
      const isNew = await this.webhookEventRepository.tryRegister(
        'whatsapp',
        eventId,
        inbound,
      );
      if (!isNew) {
        continue;
      }

      const account = await this.accountRepository.findByPhoneNumberId(
        inbound.phoneNumberId,
      );
      if (!account) {
        await this.webhookEventRepository.markProcessed('whatsapp', eventId);
        continue;
      }

      await this.unitOfWork.runInTenantTransaction(account.tenantId, async () => {
        await this.messageLogRepository.record({
          tenantId: account.tenantId,
          direction: MessageDirection.INBOUND,
          messageType: inbound.interactiveId
            ? MessageType.INTERACTIVE
            : MessageType.TEXT,
          phoneE164: inbound.fromPhoneE164,
          waMessageId: inbound.waMessageId,
          status: MessageDeliveryStatus.DELIVERED,
          idempotencyKey: `in:${inbound.waMessageId}`,
        });

        if (isOptOutMessage(inbound.text)) {
          await this.customerOptOutRepository.markOptedOut(
            account.tenantId,
            inbound.fromPhoneE164,
          );
        }
      });

      if (isOptOutMessage(inbound.text)) {
        await this.outboundQueue.enqueue({
          kind: 'text',
          tenantId: account.tenantId,
          phoneE164: inbound.fromPhoneE164,
          body: 'Você não receberá mais mensagens automáticas desta barbearia. Quando quiser agendar novamente, basta enviar uma mensagem por aqui.',
          idempotencyKey: `optout-ack:${inbound.waMessageId}`,
        });
      } else if (inbound.mediaType === 'image' && inbound.mediaId) {
        await this.outboundQueue.enqueue({
          kind: 'text',
          tenantId: account.tenantId,
          phoneE164: inbound.fromPhoneE164,
          body: 'Recebemos a imagem do seu comprovante Pix! Estamos analisando e nossa equipe confirmará no sistema em instantes.',
          idempotencyKey: `receipt-ack:${inbound.waMessageId}`,
        });
        this.eventEmitter?.emit('whatsapp.pix_receipt_received', {
          tenantId: account.tenantId,
          phoneNumberId: inbound.phoneNumberId,
          fromPhoneE164: inbound.fromPhoneE164,
          contactName: inbound.contactName,
          waMessageId: inbound.waMessageId,
          mediaId: inbound.mediaId,
          mimeType: inbound.mediaMimeType ?? 'image/jpeg',
          caption: inbound.text,
          receivedAt: inbound.receivedAt.toISOString(),
        });
      } else if (account.botEnabled) {
        await this.inboundDispatcher.dispatch({
          tenantId: account.tenantId,
          phoneNumberId: inbound.phoneNumberId,
          waMessageId: inbound.waMessageId,
          fromPhoneE164: inbound.fromPhoneE164,
          contactName: inbound.contactName,
          text: inbound.text,
          interactiveId: inbound.interactiveId,
          interactiveTitle: inbound.interactiveTitle,
          receivedAt: inbound.receivedAt.toISOString(),
        });
      }

      await this.webhookEventRepository.markProcessed('whatsapp', eventId);
      processedEvents += 1;
    }

    return { processedEvents };
  }
}
