import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { botSessionDataSchema, type BotSessionData } from '../schemas';

export class BotSessionResponse extends ApiSuccessResponse<BotSessionData> {
  constructor(
    data: BotSessionData,
    message = 'Conversa devolvida para o chatbot com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, botSessionDataSchema);
  }
}
