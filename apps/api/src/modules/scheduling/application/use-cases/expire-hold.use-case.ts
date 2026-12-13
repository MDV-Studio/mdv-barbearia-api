import { AppointmentStatus } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { AVAILABILITY_CACHE, type AvailabilityCache } from '../../domain/gateways/availability-cache.gateway';
import type { ExpireHoldJob } from '../../domain/interfaces/expire-hold-job.interface';
import { APPOINTMENT_WRITER, type AppointmentWriter } from '../../domain/repositories/appointment-writer.repository';
import { SchedulingCalendar } from '../../domain/services/scheduling-calendar';

@Injectable()
export class ExpireHoldUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APPOINTMENT_WRITER) private readonly writer: AppointmentWriter,
    @Inject(AVAILABILITY_CACHE) private readonly cache: AvailabilityCache,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
  ) {}

  async execute({ tenantId, appointmentId }: ExpireHoldJob, now = new Date()) {
    const change = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const appointment = await this.writer.lock(tenantId, appointmentId);
      if (appointment?.status !== AppointmentStatus.HOLD ||
          !appointment.holdExpiresAt || appointment.holdExpiresAt > now) {
        return null;
      }
      const policy = await this.writer.policy(tenantId);
      if (!policy) {
        return null;
      }
      await this.writer.status(tenantId, appointmentId, AppointmentStatus.EXPIRED);
      await this.audit.record({
        tenantId, entity: 'appointment', entityId: appointmentId,
        action: 'appointment.expired',
        before: { status: appointment.status },
        after: { status: AppointmentStatus.EXPIRED },
      });
      const calendar = new SchedulingCalendar(policy.timezone);
      const date = new Date(calendar.localMinute(appointment.startsAt.getTime())).toISOString().slice(0, 10);
      return { date, professionalId: appointment.professionalId };
    });
    if (change) {
      await this.cache.invalidate(tenantId, change.professionalId, change.date);
    }
    return Boolean(change);
  }
}
