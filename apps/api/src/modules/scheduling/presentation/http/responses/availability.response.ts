import { HttpStatus } from '@nestjs/common';
import type { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import { availabilityDataSchema } from '../schemas/availability-data.schema';

export class AvailabilityResponse extends ApiSuccessResponse<z.infer<typeof availabilityDataSchema>> {
  constructor(data: z.infer<typeof availabilityDataSchema>) {
    super(data, 'Disponibilidade consultada com sucesso.', HttpStatus.OK, availabilityDataSchema);
  }
}
