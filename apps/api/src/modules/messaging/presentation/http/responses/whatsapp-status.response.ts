import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  whatsappStatusDataSchema,
  type WhatsappStatusData,
} from '../schemas';

export class WhatsappStatusResponse extends ApiSuccessResponse<WhatsappStatusData> {
  constructor(
    data: WhatsappStatusData,
    message = 'Status da integração WhatsApp carregado com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, whatsappStatusDataSchema);
  }
}
