import { Inject, Injectable } from '@nestjs/common';
import { AlertSeverity } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, type AlertNotifier } from '../../../../shared/domain/ports';
import { WHATSAPP_OUTBOUND_QUEUE, type WhatsappOutboundQueueGateway } from '../../domain/gateways';

@Injectable()
export class UpdateBookingRemindersUseCase {
  constructor(
    @Inject(WHATSAPP_OUTBOUND_QUEUE) private readonly queue: WhatsappOutboundQueueGateway,
    @Inject(ALERT_NOTIFIER) private readonly alertNotifier: AlertNotifier,
  ) {}

  async execute(appointmentId: string, startsAt?: Date, timezone?: string) {
    try {
      if (startsAt && timezone) {
        await this.queue.rescheduleBookingReminders(appointmentId, startsAt, timezone);
      } else {
        await this.queue.cancelBookingReminders(appointmentId);
      }
    } catch {
      await this.alertNotifier.notify({
        severity: AlertSeverity.ERROR,
        title: 'Falha ao atualizar lembretes da reserva',
        message: 'A reserva foi alterada, mas a atualização dos lembretes falhou.',
        fingerprint: `booking-reminders-update:${appointmentId}`,
        context: UpdateBookingRemindersUseCase.name,
      });
    }
  }
}
