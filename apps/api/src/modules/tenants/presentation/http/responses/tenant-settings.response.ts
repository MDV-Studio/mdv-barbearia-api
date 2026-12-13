import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  tenantSettingsDataSchema,
  type TenantSettingsData,
} from '../schemas';

export class TenantSettingsResponse extends ApiSuccessResponse<TenantSettingsData> {
  constructor(
    data: TenantSettingsData,
    message = 'Configurações da barbearia atualizadas com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, tenantSettingsDataSchema);
  }
}
