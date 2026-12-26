import { Module } from '@nestjs/common';
import { SendCustomerOtpUseCase } from './application/use-cases/send-customer-otp.use-case';
import { UpdateBookingRemindersUseCase } from './application/use-cases/update-booking-reminders.use-case';
import {
  ConfigureWhatsappAccountUseCase,
  GetWhatsappStatusUseCase,
  HandleWhatsappWebhookUseCase,
  ProcessOutboundWhatsappMessageUseCase,
  UpdateBotSettingsUseCase,
} from './application/use-cases';
import {
  MESSAGING_PROVIDER,
  WHATSAPP_INBOUND_DISPATCHER,
  WHATSAPP_OUTBOUND_QUEUE,
} from './domain/gateways';
import {
  CUSTOMER_OPT_OUT_REPOSITORY,
  MESSAGE_LOG_REPOSITORY,
  WEBHOOK_EVENT_REPOSITORY,
  WHATSAPP_ACCOUNT_REPOSITORY,
} from './domain/repositories';
import { MetaWhatsAppCloudGateway } from './infra/gateways/meta-whatsapp-cloud.gateway';
import { CustomerOptOutPrismaRepository } from './infra/persistence/prisma/customer-opt-out.prisma.repository';
import { MessageLogPrismaRepository } from './infra/persistence/prisma/message-log.prisma.repository';
import { WebhookEventPrismaRepository } from './infra/persistence/prisma/webhook-event.prisma.repository';
import { WhatsappAccountPrismaRepository } from './infra/persistence/prisma/whatsapp-account.prisma.repository';
import { BullMqWhatsappInboundDispatcher } from './infra/queues/bullmq-whatsapp-inbound-dispatcher';
import { BullMqWhatsappOutboundQueueGateway } from './infra/queues/bullmq-whatsapp-outbound-queue.gateway';
import { WhatsappOutboundWorker } from './infra/queues/whatsapp-outbound.worker';
import { WhatsappAdminController } from './presentation/http/controllers/whatsapp-admin.controller';
import { WhatsappWebhookController } from './presentation/http/controllers/whatsapp-webhook.controller';

@Module({
  controllers: [WhatsappAdminController, WhatsappWebhookController],
  providers: [
    {
      provide: MESSAGING_PROVIDER,
      useClass: MetaWhatsAppCloudGateway,
    },
    {
      provide: WHATSAPP_ACCOUNT_REPOSITORY,
      useClass: WhatsappAccountPrismaRepository,
    },
    {
      provide: MESSAGE_LOG_REPOSITORY,
      useClass: MessageLogPrismaRepository,
    },
    {
      provide: WEBHOOK_EVENT_REPOSITORY,
      useClass: WebhookEventPrismaRepository,
    },
    {
      provide: CUSTOMER_OPT_OUT_REPOSITORY,
      useClass: CustomerOptOutPrismaRepository,
    },
    {
      provide: WHATSAPP_OUTBOUND_QUEUE,
      useClass: BullMqWhatsappOutboundQueueGateway,
    },
    {
      provide: WHATSAPP_INBOUND_DISPATCHER,
      useClass: BullMqWhatsappInboundDispatcher,
    },
    ConfigureWhatsappAccountUseCase,
    GetWhatsappStatusUseCase,
    HandleWhatsappWebhookUseCase,
    ProcessOutboundWhatsappMessageUseCase,
    UpdateBotSettingsUseCase,
    WhatsappOutboundWorker,
    SendCustomerOtpUseCase,
    UpdateBookingRemindersUseCase,
  ],
  exports: [WHATSAPP_OUTBOUND_QUEUE, SendCustomerOtpUseCase, UpdateBookingRemindersUseCase],
})
export class MessagingModule {}
