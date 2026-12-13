import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  whatsappAccountDataSchema,
  type WhatsappAccountData,
} from '../schemas';

export class WhatsappAccountResponse extends ApiSuccessResponse<WhatsappAccountData> {
  constructor(
    data: WhatsappAccountData,
    message = 'Conta WhatsApp Cloud API configurada com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, whatsappAccountDataSchema);
  }
}
