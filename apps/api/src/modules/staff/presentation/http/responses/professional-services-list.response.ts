import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  professionalServicesListDataSchema,
  type ProfessionalServicesListData,
} from '../schemas';

export class ProfessionalServicesListResponse extends ApiSuccessResponse<ProfessionalServicesListData> {
  constructor(
    data: ProfessionalServicesListData,
    message = 'Serviços do profissional atualizados com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, professionalServicesListDataSchema);
  }
}
