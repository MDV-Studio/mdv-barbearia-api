import { HttpStatus } from '@nestjs/common';
import type { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import { publicBookingCreatedSchema } from '../schemas/public-booking-created.schema';

export class PublicBookingCreatedResponse extends ApiSuccessResponse<z.infer<typeof publicBookingCreatedSchema>> {
  constructor(data: z.infer<typeof publicBookingCreatedSchema>) {
    super(data, 'Reserva confirmada com sucesso.', HttpStatus.CREATED, publicBookingCreatedSchema);
  }
}
