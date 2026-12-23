import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import {
  publicAvailabilityDaysDataSchema,
  type PublicAvailabilityDaysData,
} from '../schemas/public-availability-days-data.schema';

export class PublicAvailabilityDaysResponse extends ApiSuccessResponse<PublicAvailabilityDaysData> {
  constructor(data: PublicAvailabilityDaysData) {
    super(
      data,
      'Dias disponíveis consultados com sucesso.',
      HttpStatus.OK,
      publicAvailabilityDaysDataSchema,
    );
  }
}
