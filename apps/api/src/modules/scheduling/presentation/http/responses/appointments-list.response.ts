import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { AppointmentSummary } from '../../../domain/interfaces/appointment-summary.interface';
import { appointmentSummarySchema } from '../schemas/appointment-summary.schema';

export class AppointmentsListResponse extends ApiSuccessResponse<AppointmentSummary[]> {
  constructor(data: AppointmentSummary[]) {
    super(data, 'Agenda consultada com sucesso.', HttpStatus.OK, z.array(appointmentSummarySchema));
  }
}
