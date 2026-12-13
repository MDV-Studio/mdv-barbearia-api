import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { PublicBookingStatus } from '../../../domain/interfaces/public-booking-status.interface';
import { publicBookingStatusSchema } from '../schemas/public-booking-status.schema';

export class PublicBookingStatusResponse extends ApiSuccessResponse<PublicBookingStatus> {
  constructor(data: PublicBookingStatus) {
    super(data, 'Status da reserva consultado com sucesso.', HttpStatus.OK, publicBookingStatusSchema);
  }
}
