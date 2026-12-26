import { AppointmentStatus } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { ListCustomerAppointmentsUseCase } from '../../../scheduling/application/use-cases/list-customer-appointments.use-case';
import {
  PUBLIC_BOOKING_REPOSITORY,
  type PublicBookingRepository,
} from '../../domain/repositories/public-booking.repository';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class GetCustomerCancelPreviewUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PUBLIC_BOOKING_REPOSITORY)
    private readonly repository: PublicBookingRepository,
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly listAppointments: ListCustomerAppointmentsUseCase,
  ) {}

  async execute(slug: string, tenantId: string, customerId: string, appointmentId: string) {
    const tenant = await this.resolveTenant.execute(slug);
    const [appointments, storefront] = await Promise.all([
      this.listAppointments.execute(tenantId, customerId),
      this.unitOfWork.runInTenantTransaction(tenantId, () =>
        this.repository.storefront(tenant),
      ),
    ]);

    const found = appointments.find((item) => item.id === appointmentId);
    if (!found) {
      throw new ResourceNotFoundError('Agendamento não encontrado.');
    }

    const cancelDeadlineHours = storefront.settings.cancelDeadlineHours;
    const startsAtMs = Date.parse(found.startsAt);
    const nowMs = Date.now();
    const isFutureConfirmed =
      found.status === AppointmentStatus.CONFIRMED && startsAtMs > nowMs;

    if (!isFutureConfirmed) {
      return {
        allowed: false,
        policyText: 'Este agendamento não pode mais ser cancelado.',
        refundCents: 0,
        cancelDeadlineHours,
      };
    }

    if (found.paidTotalCents > 0) {
      return {
        allowed: false,
        policyText:
          'Este agendamento possui pagamento registrado. Para cancelar e solicitar estorno, fale diretamente com a barbearia.',
        refundCents: 0,
        cancelDeadlineHours,
      };
    }

    const hoursUntil = (startsAtMs - nowMs) / 3_600_000;
    const policyText =
      hoursUntil >= cancelDeadlineHours
        ? `Cancelamento gratuito disponível (prazo da barbearia: ${cancelDeadlineHours}h antes do horário).`
        : `Você ainda pode cancelar sem cobrança antes do horário marcado (antecedência recomendada: ${cancelDeadlineHours}h).`;

    return {
      allowed: true,
      policyText,
      refundCents: 0,
      cancelDeadlineHours,
    };
  }
}
