import { Global, Module } from '@nestjs/common';
import { ALERT_NOTIFIER } from '../../domain/ports';
import { DiscordWebhookAlertGateway } from '../alerts/discord-webhook-alert.gateway';
import { StructuredLoggerService } from '../logging/structured-logger.service';

@Global()
@Module({
  providers: [
    StructuredLoggerService,
    {
      provide: ALERT_NOTIFIER,
      useClass: DiscordWebhookAlertGateway,
    },
  ],
  exports: [StructuredLoggerService, ALERT_NOTIFIER],
})
export class ObservabilityModule {}
