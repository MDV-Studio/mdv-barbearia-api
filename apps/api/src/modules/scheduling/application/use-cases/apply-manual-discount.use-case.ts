import { AppointmentStatus, UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { Permission } from '../../../../shared/domain/enums';
import { ForbiddenError, ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { AppointmentConflictError } from '../../domain/errors/appointment-conflict.error';
import { APPOINTMENT_WRITER, type AppointmentWriter } from '../../domain/repositories/appointment-writer.repository';
import { appointmentFinancialStatus } from '../../domain/services/appointment-financial-status';
import type { ApplyManualDiscountCommand } from '../commands/apply-manual-discount.command';
import { GetAppointmentUseCase } from './get-appointment.use-case';

@Injectable()
export class ApplyManualDiscountUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_WRITER) private readonly writer: AppointmentWriter,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
    private readonly getAppointment: GetAppointmentUseCase,
  ) {}

  async execute(user: AuthenticatedUser, id: string, command: ApplyManualDiscountCommand) {
    const { tenantId } = user;
    const { amountCents, reason } = command.props;
    if (!user.permissions.includes(Permission.MANUAL_DISCOUNT_APPLY) ||
        (user.role !== UserRole.OWNER && user.role !== UserRole.RECEPTION)) {
      throw new ForbiddenError('Seu perfil não pode aplicar desconto manual.');
    }

    await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      if (user.role === UserRole.RECEPTION) {
        const maximum = (await this.writer.policy(tenantId))?.receptionManualDiscountLimitCents;
        if (maximum == null || amountCents > maximum) {
          throw new ForbiddenError('Desconto manual fora do limite autorizado para a recepção.');
        }
      }
      const appointment = await this.writer.lock(tenantId, id);
      if (!appointment) {
        throw new ResourceNotFoundError('Agendamento não encontrado.');
      }
      if (appointment.status !== AppointmentStatus.IN_PROGRESS && appointment.status !== AppointmentStatus.CONFIRMED) {
        throw new AppointmentConflictError('Aplique o desconto em uma comanda ativa.');
      }
      const totalNetCents = appointment.totalNetCents + appointment.manualDiscountCents - amountCents;
      if (totalNetCents < appointment.paidTotalCents) {
        throw new AppointmentConflictError('O total não pode ficar abaixo do valor recebido.');
      }
      await this.writer.updateTotals(tenantId, id, {
        totalGrossCents: appointment.totalGrossCents,
        totalNetCents,
        financialStatus: appointmentFinancialStatus(appointment.financialStatus, totalNetCents, appointment.paidTotalCents),
        manualDiscountCents: amountCents,
        manualDiscountReason: reason,
      });
      await this.audit.record({
        tenantId, userId: user.userId, entity: 'appointment', entityId: id,
        action: 'appointment.manual_discount',
        before: { amountCents: appointment.manualDiscountCents, reason: appointment.manualDiscountReason },
        after: { amountCents, reason },
      });
    });
    return this.getAppointment.execute(user, id);
  }
}
