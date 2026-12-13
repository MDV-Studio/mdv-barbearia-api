import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { timeOffDataSchema, type TimeOffData } from '../schemas';

export class TimeOffResponse extends ApiSuccessResponse<TimeOffData> {
  constructor(
    data: TimeOffData,
    message = 'Folga/bloqueio registrado com sucesso.',
  ) {
    super(data, message, HttpStatus.CREATED, timeOffDataSchema);
  }
}
