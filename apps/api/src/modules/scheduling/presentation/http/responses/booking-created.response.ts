import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { BookingResult } from '../../../domain/interfaces/booking-result.interface';
import { bookingDataSchema } from '../schemas/booking-data.schema';

export class BookingCreatedResponse extends ApiSuccessResponse<BookingResult> {
  constructor(data: BookingResult) {
    super(data, 'Reserva criada com sucesso.', HttpStatus.CREATED, bookingDataSchema);
  }
}
