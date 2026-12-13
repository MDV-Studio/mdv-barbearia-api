import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  barberDashboardDataSchema,
  type BarberDashboardData,
} from '../schemas';

export class BarberDashboardResponse extends ApiSuccessResponse<BarberDashboardData> {
  constructor(
    data: BarberDashboardData,
    message = 'Métricas do dashboard carregadas com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, barberDashboardDataSchema);
  }
}
