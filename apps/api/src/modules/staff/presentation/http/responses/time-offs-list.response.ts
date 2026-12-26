import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  timeOffsListDataSchema,
  type TimeOffsListData,
} from '../schemas';

export class TimeOffsListResponse extends ApiSuccessResponse<TimeOffsListData> {
  constructor(data: TimeOffsListData) {
    super(
      data,
      'Bloqueios consultados com sucesso.',
      HttpStatus.OK,
      timeOffsListDataSchema,
    );
  }
}
