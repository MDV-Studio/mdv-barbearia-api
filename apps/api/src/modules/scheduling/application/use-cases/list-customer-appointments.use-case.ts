import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { APPOINTMENT_READER, type AppointmentReader } from '../../domain/repositories/appointment-reader.repository';

@Injectable()
export class ListCustomerAppointmentsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_READER) private readonly appointments: AppointmentReader,
  ) {}

  execute(tenantId: string, customerId: string) {
    return this.unitOfWork.runInTenantTransaction(tenantId, () => this.appointments.listForCustomer(tenantId, customerId));
  }
}
