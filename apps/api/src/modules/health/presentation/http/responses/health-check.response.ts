import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { healthCheckDataSchema, type HealthCheckData } from '../schemas';

export class HealthCheckResponse extends ApiSuccessResponse<HealthCheckData> {
  constructor(data: HealthCheckData, message = 'API operacional.') {
    super(data, message, HttpStatus.OK, healthCheckDataSchema);
  }
}
