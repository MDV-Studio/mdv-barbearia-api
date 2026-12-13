import { Inject, Injectable } from '@nestjs/common';
import {
  SECRETS_CIPHER,
  UNIT_OF_WORK,
  type SecretsCipher,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import {
  MessageDeliveryStatus,
  MessageDirection,
  MessageLanguageCode,
  MessageType,
} from '../../domain/enums';
import {
  MESSAGING_PROVIDER,
  type MessagingProvider,
  type WhatsappOutboundJobPayload,
} from '../../domain/gateways';
import {
  CUSTOMER_OPT_OUT_REPOSITORY,
  MESSAGE_LOG_REPOSITORY,
  WHATSAPP_ACCOUNT_REPOSITORY,
  type CustomerOptOutRepository,
  type MessageLogRepository,
  type WhatsappAccountRepository,
} from '../../domain/repositories';

@Injectable()
export class ProcessOutboundWhatsappMessageUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(WHATSAPP_ACCOUNT_REPOSITORY)
    private readonly accountRepository: WhatsappAccountRepository,
    @Inject(CUSTOMER_OPT_OUT_REPOSITORY)
    private readonly customerOptOutRepository: CustomerOptOutRepository,
    @Inject(MESSAGE_LOG_REPOSITORY)
    private readonly messageLogRepository: MessageLogRepository,
    @Inject(MESSAGING_PROVIDER)
    private readonly messagingProvider: MessagingProvider,
    @Inject(SECRETS_CIPHER)
    private readonly secretsCipher: SecretsCipher,
  ) {}

  async execute(payload: WhatsappOutboundJobPayload): Promise<void> {
    if (payload.kind === 'template' && payload.otp && Date.parse(payload.otp.expiresAt) <= Date.now()) {
      return;
    }
    const account = await this.unitOfWork.runInTenantTransaction(
      payload.tenantId,
      () => this.accountRepository.findByTenantId(payload.tenantId),
    );

    if (!account) {
      return;
    }

    if (payload.kind === 'template' && !payload.bypassOptIn) {
      const optedIn = await this.unitOfWork.runInTenantTransaction(
        payload.tenantId,
        () =>
          this.customerOptOutRepository.isOptedIn(
            payload.tenantId,
            payload.phoneE164,
          ),
      );
      if (!optedIn) {
        return;
      }
    }

    const credentials = {
      phoneNumberId: account.phoneNumberId,
      accessToken: this.secretsCipher.decrypt(account.encryptedAccessToken),
    };

    const result = await this.sendViaProvider(credentials, payload);

    await this.unitOfWork.runInTenantTransaction(payload.tenantId, () =>
      this.messageLogRepository.record({
        tenantId: payload.tenantId,
        customerId:
          'customerId' in payload ? (payload.customerId ?? null) : null,
        appointmentId:
          'appointmentId' in payload ? (payload.appointmentId ?? null) : null,
        direction: MessageDirection.OUTBOUND,
        messageType:
          payload.kind === 'template'
            ? MessageType.TEMPLATE
            : payload.kind === 'text'
              ? MessageType.TEXT
              : MessageType.INTERACTIVE,
        templateName:
          payload.kind === 'template' ? payload.templateName : null,
        phoneE164: payload.phoneE164,
        waMessageId: result.waMessageId,
        status: MessageDeliveryStatus.SENT,
        idempotencyKey: payload.idempotencyKey,
      }),
    );
  }

  private sendViaProvider(
    credentials: { phoneNumberId: string; accessToken: string },
    payload: WhatsappOutboundJobPayload,
  ) {
    if (payload.kind === 'template') {
      return this.messagingProvider.sendTemplateMessage({
        credentials,
        phoneE164: payload.phoneE164,
        templateName: payload.templateName,
        languageCode: MessageLanguageCode.PT_BR,
        variables: payload.variables,
        idempotencyKey: payload.idempotencyKey,
        authenticationCode: payload.otp ? this.secretsCipher.decrypt(payload.otp.encryptedCode) : undefined,
      });
    }

    if (payload.kind === 'text') {
      return this.messagingProvider.sendTextMessage({
        credentials,
        phoneE164: payload.phoneE164,
        body: payload.body,
        idempotencyKey: payload.idempotencyKey,
      });
    }

    if (payload.kind === 'buttons') {
      return this.messagingProvider.sendInteractiveButtons({
        credentials,
        phoneE164: payload.phoneE164,
        body: payload.body,
        footer: payload.footer,
        buttons: payload.buttons,
        idempotencyKey: payload.idempotencyKey,
      });
    }

    return this.messagingProvider.sendInteractiveList({
      credentials,
      phoneE164: payload.phoneE164,
      body: payload.body,
      buttonText: payload.buttonText,
      footer: payload.footer,
      sections: payload.sections,
      idempotencyKey: payload.idempotencyKey,
    });
  }
}
