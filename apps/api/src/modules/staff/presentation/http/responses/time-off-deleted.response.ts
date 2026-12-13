import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  timeOffDeletedDataSchema,
  type TimeOffDeletedData,
} from '../schemas';

export class TimeOffDeletedResponse extends ApiSuccessResponse<TimeOffDeletedData> {
  constructor(message = 'Folga/bloqueio removido com sucesso.') {
    super({ deleted: true }, message, HttpStatus.OK, timeOffDeletedDataSchema);
  }
}
