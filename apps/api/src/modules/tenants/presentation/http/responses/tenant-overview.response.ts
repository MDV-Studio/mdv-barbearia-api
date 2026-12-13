import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  tenantOverviewDataSchema,
  type TenantOverviewData,
} from '../schemas';

export class TenantOverviewResponse extends ApiSuccessResponse<TenantOverviewData> {
  constructor(
    data: TenantOverviewData,
    message = 'Dados da barbearia carregados com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, tenantOverviewDataSchema);
  }
}
