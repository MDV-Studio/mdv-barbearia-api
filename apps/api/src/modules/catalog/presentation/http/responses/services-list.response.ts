import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { servicesListDataSchema, type ServicesListData } from '../schemas';

export class ServicesListResponse extends ApiSuccessResponse<ServicesListData> {
  constructor(
    data: ServicesListData,
    message = 'Serviços carregados com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, servicesListDataSchema);
  }
}
