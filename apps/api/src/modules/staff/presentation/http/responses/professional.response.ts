import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { professionalDataSchema, type ProfessionalData } from '../schemas';

export class ProfessionalResponse extends ApiSuccessResponse<ProfessionalData> {
  constructor(
    data: ProfessionalData,
    message = 'Profissional salvo com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, professionalDataSchema);
  }
}
