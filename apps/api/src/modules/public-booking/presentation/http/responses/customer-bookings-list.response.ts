import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { appointmentDetailSchema } from '../../../../scheduling/presentation/http/schemas/appointment-detail.schema';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { AppointmentDetail } from '../../../../scheduling/domain/interfaces/appointment-detail.interface';

export class CustomerBookingsListResponse extends ApiSuccessResponse<AppointmentDetail[]> {
  constructor(data: AppointmentDetail[]) {
    super(data, 'Reservas consultadas com sucesso.', HttpStatus.OK, z.array(appointmentDetailSchema));
  }
}
