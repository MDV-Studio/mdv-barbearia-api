import { Global, Module } from '@nestjs/common';
import { ALERT_NOTIFIER } from '../../domain/ports';
import { DiscordWebhookAlertGateway } from '../alerts/discord-webhook-alert.gateway';
import { DiscordLogService } from '../logging/discord-log.service';
import { StructuredLoggerService } from '../logging/structured-logger.service';
import { ObservabilityAdminController } from './observability-admin.controller';

@Global()
@Module({
  controllers: [ObservabilityAdminController],
  providers: [
    DiscordLogService,
    StructuredLoggerService,
    {
      provide: ALERT_NOTIFIER,
      useClass: DiscordWebhookAlertGateway,
    },
  ],
  exports: [DiscordLogService, StructuredLoggerService, ALERT_NOTIFIER],
})
export class ObservabilityModule {}
