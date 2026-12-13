import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { AppointmentDetail } from '../../../domain/interfaces/appointment-detail.interface';
import { appointmentDetailSchema } from '../schemas/appointment-detail.schema';

export class AppointmentDetailResponse extends ApiSuccessResponse<AppointmentDetail> {
  constructor(data: AppointmentDetail) {
    super(data, 'Agendamento consultado com sucesso.', HttpStatus.OK, appointmentDetailSchema);
  }
}
