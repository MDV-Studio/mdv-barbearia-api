import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { APPOINTMENT_READER, type AppointmentReader } from '../../domain/repositories/appointment-reader.repository';
import type { ListAppointmentsCommand } from '../commands/list-appointments.command';

@Injectable()
export class ListAppointmentsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_READER) private readonly appointments: AppointmentReader,
  ) {}

  execute(user: AuthenticatedUser, command: ListAppointmentsCommand) {
    const { from, to, professionalId } = command.props;
    const ownCalendar = user.role === UserRole.PROFESSIONAL;
    if (ownCalendar && (!user.professionalId || (professionalId && professionalId !== user.professionalId))) {
      return Promise.resolve([]);
    }
    return this.unitOfWork.runInTenantTransaction(user.tenantId, () =>
      this.appointments.list(user.tenantId, {
        startsBefore: to,
        endsAfter: from,
        professionalId: ownCalendar ? user.professionalId ?? undefined : professionalId,
      }),
    );
  }
}
