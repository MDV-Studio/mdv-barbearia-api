import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { APPOINTMENT_READER, type AppointmentReader } from '../../domain/repositories/appointment-reader.repository';

@Injectable()
export class GetAppointmentUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_READER) private readonly appointments: AppointmentReader,
  ) {}

  async execute(user: AuthenticatedUser, id: string) {
    const ownCalendar = user.role === UserRole.PROFESSIONAL;
    if (ownCalendar && !user.professionalId) {
      throw new ResourceNotFoundError('Agendamento não encontrado.');
    }
    return this.detail(user.tenantId, id, ownCalendar ? user.professionalId ?? undefined : undefined);
  }

  forCustomer(tenantId: string, customerId: string, id: string) {
    return this.detail(tenantId, id, undefined, customerId);
  }

  private async detail(tenantId: string, id: string, professionalId?: string, customerId?: string) {
    const appointment = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.appointments.detail(tenantId, id, professionalId, customerId),
    );
    if (!appointment) {
      throw new ResourceNotFoundError('Agendamento não encontrado.');
    }
    return appointment;
  }
}
