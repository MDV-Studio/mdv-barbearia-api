import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  workingHoursListDataSchema,
  type WorkingHoursListData,
} from '../schemas';

export class WorkingHoursListResponse extends ApiSuccessResponse<WorkingHoursListData> {
  constructor(
    data: WorkingHoursListData,
    message = 'Expediente semanal atualizado com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, workingHoursListDataSchema);
  }
}
