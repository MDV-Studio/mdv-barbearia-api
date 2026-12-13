import {
  AppointmentStatus, calculateQuote, PaymentChannel, PaymentMethod, PaymentMode, UserRole,
} from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { AppointmentConflictError } from '../../domain/errors/appointment-conflict.error';
import { APPOINTMENT_WRITER, type AppointmentWriter } from '../../domain/repositories/appointment-writer.repository';
import { AVAILABILITY_REPOSITORY, type AvailabilityRepository } from '../../domain/repositories/availability.repository';
import { appointmentFinancialStatus } from '../../domain/services/appointment-financial-status';
import type { AddAppointmentItemCommand } from '../commands/add-appointment-item.command';
import { GetAppointmentUseCase } from './get-appointment.use-case';

@Injectable()
export class AddAppointmentItemUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_WRITER) private readonly writer: AppointmentWriter,
    @Inject(AVAILABILITY_REPOSITORY) private readonly availability: AvailabilityRepository,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
    private readonly getAppointment: GetAppointmentUseCase,
  ) {}

  async execute(user: AuthenticatedUser, id: string, command: AddAppointmentItemCommand) {
    const { tenantId } = user;
    const scope = user.role === UserRole.PROFESSIONAL ? user.professionalId : undefined;
    if (scope === null) {
      throw new ResourceNotFoundError('Agendamento não encontrado.');
    }
    await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const appointment = await this.writer.lock(tenantId, id, scope);
      if (!appointment) {
        throw new ResourceNotFoundError('Agendamento não encontrado.');
      }
      if (appointment.status !== AppointmentStatus.IN_PROGRESS) {
        throw new AppointmentConflictError('Inicie o atendimento antes de acrescentar serviços.');
      }
      const { serviceId } = command.props;
      const settings = await this.availability.settings(tenantId, appointment.professionalId, [serviceId]);
      if (!settings) {
        throw new ResourceNotFoundError('Serviço indisponível para este profissional.');
      }
      const quote = calculateQuote({
        items: settings.items.map((item) => ({ ...item, isExtra: true })),
        paymentMode: PaymentMode.ON_SITE,
        paymentChannel: PaymentChannel.CASH_REGISTER,
        paymentMethod: PaymentMethod.OTHER,
        settings: { defaultPrepayDiscountPercent: 0, prepayDiscountMethods: [] },
      });
      const totalNetCents = appointment.totalNetCents + quote.totalNetCents;
      await this.writer.addItem(tenantId, id, quote.items[0]);
      await this.writer.updateTotals(tenantId, id, {
        totalGrossCents: appointment.totalGrossCents + quote.totalGrossCents,
        totalNetCents,
        financialStatus: appointmentFinancialStatus(appointment.financialStatus, totalNetCents, appointment.paidTotalCents),
      });
      await this.audit.record({
        tenantId, userId: user.userId, entity: 'appointment', entityId: id,
        action: 'appointment.extra_added',
        after: { serviceId, totalNetCents },
      });
    });
    return this.getAppointment.execute(user, id);
  }
}
