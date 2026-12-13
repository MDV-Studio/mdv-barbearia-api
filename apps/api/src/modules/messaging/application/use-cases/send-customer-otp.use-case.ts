import { Inject, Injectable } from '@nestjs/common';
import { SECRETS_CIPHER, type SecretsCipher } from '../../../../shared/domain/ports';
import { WHATSAPP_OUTBOUND_QUEUE, type WhatsappOutboundQueueGateway } from '../../domain/gateways';

@Injectable()
export class SendCustomerOtpUseCase {
  constructor(
    @Inject(WHATSAPP_OUTBOUND_QUEUE) private readonly queue: WhatsappOutboundQueueGateway,
    @Inject(SECRETS_CIPHER) private readonly cipher: SecretsCipher,
  ) {}

  execute(tenantId: string, customerId: string, phoneE164: string, id: string, code: string, expiresAt: Date) {
    return this.queue.enqueue({
      kind: 'template',
      tenantId,
      customerId,
      phoneE164,
      templateName: 'customer_otp',
      variables: [],
      bypassOptIn: true,
      idempotencyKey: `customer-otp-${id}`,
      otp: { encryptedCode: this.cipher.encrypt(code), expiresAt: expiresAt.toISOString() },
    });
  }
}
