import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { tenantProfileDataSchema, type TenantProfileData } from '../schemas';

export class TenantProfileResponse extends ApiSuccessResponse<TenantProfileData> {
  constructor(
    data: TenantProfileData,
    message = 'Vitrine da barbearia atualizada com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, tenantProfileDataSchema);
  }
}
