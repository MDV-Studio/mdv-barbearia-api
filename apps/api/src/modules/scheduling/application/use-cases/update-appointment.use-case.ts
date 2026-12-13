import { AppointmentStatus, UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { AppointmentConflictError } from '../../domain/errors/appointment-conflict.error';
import { SlotUnavailableError } from '../../domain/errors/slot-unavailable.error';
import { AVAILABILITY_CACHE, type AvailabilityCache } from '../../domain/gateways/availability-cache.gateway';
import { SLOT_LOCK, type SlotLock } from '../../domain/gateways/slot-lock.gateway';
import { APPOINTMENT_WRITER, type AppointmentWriter } from '../../domain/repositories/appointment-writer.repository';
import { AVAILABILITY_REPOSITORY, type AvailabilityRepository } from '../../domain/repositories/availability.repository';
import { calculateAvailability } from '../../domain/services/calculate-availability';
import { MINUTE_MS, SchedulingCalendar } from '../../domain/services/scheduling-calendar';
import type { UpdateAppointmentCommand } from '../commands/update-appointment.command';
import { GetAppointmentUseCase } from './get-appointment.use-case';

const transitions: Partial<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  [AppointmentStatus.CONFIRMED]: [AppointmentStatus.IN_PROGRESS, AppointmentStatus.NO_SHOW, AppointmentStatus.CANCELLED],
  [AppointmentStatus.IN_PROGRESS]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
};

interface AppointmentUpdateActor {
  tenantId: string;
  userId?: string;
  professionalId?: string;
  customerId?: string;
}

@Injectable()
export class UpdateAppointmentUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_WRITER) private readonly writer: AppointmentWriter,
    @Inject(AVAILABILITY_REPOSITORY) private readonly availability: AvailabilityRepository,
    @Inject(AVAILABILITY_CACHE) private readonly cache: AvailabilityCache,
    @Inject(SLOT_LOCK) private readonly slotLock: SlotLock,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
    private readonly getAppointment: GetAppointmentUseCase,
  ) {}

  async execute(user: AuthenticatedUser, id: string, command: UpdateAppointmentCommand) {
    const professionalScope = user.role === UserRole.PROFESSIONAL ? user.professionalId : undefined;
    if (professionalScope === null) {
      throw new ResourceNotFoundError('Agendamento não encontrado.');
    }
    await this.change(
      { tenantId: user.tenantId, userId: user.userId, professionalId: professionalScope }, id, command,
    );
    return this.getAppointment.execute(user, id);
  }

  async forCustomer(tenantId: string, customerId: string, id: string, command: UpdateAppointmentCommand) {
    await this.change({ tenantId, customerId }, id, command);
    return this.getAppointment.forCustomer(tenantId, customerId, id);
  }

  private async change(actor: AppointmentUpdateActor, id: string, command: UpdateAppointmentCommand) {
    const { tenantId, customerId } = actor;
    const locks: (() => Promise<void>)[] = [];
    const affected = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const current = await this.writer.lock(tenantId, id, actor.professionalId, customerId);
      const policy = await this.writer.policy(tenantId);
      if (!current || !policy) {
        throw new ResourceNotFoundError('Agendamento não encontrado.');
      }

      const calendar = new SchedulingCalendar(policy.timezone);
      const localDate = (instant: number) => new Date(calendar.localMinute(instant)).toISOString().slice(0, 10);
      const oldDate = localDate(current.startsAt.getTime());
      const input = command.props;
      const entry = { tenantId, userId: actor.userId, entity: 'appointment', entityId: id };
      if (customerId) {
        if ('startsAt' in input) {
          if (current.startsAt.getTime() < Date.now() + policy.minNoticeMinutes * MINUTE_MS) {
            throw new AppointmentConflictError('O prazo para remarcar este agendamento terminou.');
          }
        } else {
          if (input.status !== AppointmentStatus.CANCELLED) {
            throw new AppointmentConflictError('O cliente pode apenas cancelar o agendamento.');
          }
          if (current.status === AppointmentStatus.CANCELLED) {
            return { professionalId: current.professionalId, dates: new Set<string>() };
          }
          if (current.status !== AppointmentStatus.CONFIRMED || current.startsAt.getTime() <= Date.now()) {
            throw new AppointmentConflictError('Este agendamento não pode ser cancelado pelo cliente.');
          }
          if (current.paidTotalCents > 0) {
            throw new AppointmentConflictError('Entre em contato com a barbearia para cancelar uma reserva com pagamento.');
          }
        }
      }
      if ('startsAt' in input) {
        if (current.status !== AppointmentStatus.CONFIRMED) {
          throw new AppointmentConflictError('Apenas agendamentos confirmados podem ser remarcados.');
        }
        const normalizedStart = new Date(input.startsAt).toISOString();
        const release = await this.slotLock.acquire(tenantId, current.professionalId, normalizedStart);
        if (!release) {
          throw new SlotUnavailableError();
        }
        locks.push(release);
        const newDate = localDate(Date.parse(input.startsAt));
        const day = await this.availability.day(tenantId, current.professionalId, newDate, policy.timezone, id);
        const durationMin = (current.endsAt.getTime() - current.startsAt.getTime()) / MINUTE_MS;
        const slot = calculateAvailability(current.professionalId, newDate, day, { ...policy, durationMin }, new Date())
          .find(({ startsAt }) => startsAt === normalizedStart);
        if (!slot) {
          throw new SlotUnavailableError();
        }
        await this.writer.reschedule(tenantId, id, new Date(slot.startsAt), new Date(slot.endsAt));
        await this.audit.record({
          ...entry,
          action: 'appointment.rescheduled',
          before: { startsAt: current.startsAt.toISOString(), endsAt: current.endsAt.toISOString() },
          after: { ...slot, ...(customerId ? { customerId } : {}) },
        });
        return { professionalId: current.professionalId, dates: new Set([oldDate, newDate]) };
      }

      if (!transitions[current.status]?.includes(input.status)) {
        throw new AppointmentConflictError('Transição de status não permitida.');
      }
      if (input.status === AppointmentStatus.COMPLETED && policy.requirePaymentToComplete &&
          current.totalNetCents > 0 && current.paidTotalCents === 0) {
        throw new AppointmentConflictError('Registre o pagamento da comanda antes de concluir.');
      }
      await this.writer.status(tenantId, id, input.status, input.cancelReason);
      await this.audit.record({
        ...entry,
        action: `appointment.${input.status}`,
        before: { status: current.status },
        after: { status: input.status, cancelReason: input.cancelReason ?? null, ...(customerId ? { customerId } : {}) },
      });
      return { professionalId: current.professionalId, dates: new Set([oldDate]) };
    }).finally(() => Promise.all(locks.map((release) => release())));
    await Promise.all([...affected.dates].map((date) => this.cache.invalidate(tenantId, affected.professionalId, date)));
  }
}
