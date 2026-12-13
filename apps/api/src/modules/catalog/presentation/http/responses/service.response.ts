import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { serviceDataSchema, type ServiceData } from '../schemas';

export class ServiceResponse extends ApiSuccessResponse<ServiceData> {
  constructor(
    data: ServiceData,
    message = 'Serviço salvo com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, serviceDataSchema);
  }
}
