import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  whatsappWebhookAckDataSchema,
  type WhatsappWebhookAckData,
} from '../schemas';

export class WhatsappWebhookAckResponse extends ApiSuccessResponse<WhatsappWebhookAckData> {
  constructor(
    data: WhatsappWebhookAckData,
    message = 'Webhook WhatsApp processado.',
  ) {
    super(data, message, HttpStatus.OK, whatsappWebhookAckDataSchema);
  }
}
