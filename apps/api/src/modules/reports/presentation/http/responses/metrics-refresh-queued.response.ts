import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  metricsRefreshQueuedDataSchema,
  type MetricsRefreshQueuedData,
} from '../schemas';

export class MetricsRefreshQueuedResponse extends ApiSuccessResponse<MetricsRefreshQueuedData> {
  constructor(
    data: MetricsRefreshQueuedData,
    message = 'Extração de métricas enfileirada em background.',
  ) {
    super(
      data,
      message,
      HttpStatus.ACCEPTED,
      metricsRefreshQueuedDataSchema,
    );
  }
}
