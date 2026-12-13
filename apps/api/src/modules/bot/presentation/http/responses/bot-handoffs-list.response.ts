import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  botHandoffsListDataSchema,
  type BotHandoffsListData,
} from '../schemas';

export class BotHandoffsListResponse extends ApiSuccessResponse<BotHandoffsListData> {
  constructor(
    data: BotHandoffsListData,
    message = 'Atendimentos transferidos para humanos carregados com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, botHandoffsListDataSchema);
  }
}
