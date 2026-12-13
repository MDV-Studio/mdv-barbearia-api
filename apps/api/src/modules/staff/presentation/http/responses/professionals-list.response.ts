import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  professionalsListDataSchema,
  type ProfessionalsListData,
} from '../schemas';

export class ProfessionalsListResponse extends ApiSuccessResponse<ProfessionalsListData> {
  constructor(
    data: ProfessionalsListData,
    message = 'Profissionais carregados com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, professionalsListDataSchema);
  }
}
