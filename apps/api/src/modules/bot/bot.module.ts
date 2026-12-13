import { Module } from '@nestjs/common';
import { CustomersModule } from '../customers/customers.module';
import { MessagingModule } from '../messaging/messaging.module';
import { SchedulingModule } from '../scheduling/scheduling.module';
import { PrepareBotBookingUseCase } from './application/use-cases/prepare-bot-booking.use-case';
import {
  ListBotHandoffsUseCase,
  ProcessBotInboundMessageUseCase,
  ResolveBotHandoffUseCase,
} from './application/use-cases';
import {
  BOT_CATALOG_READER,
  BOT_SESSION_CACHE,
} from './domain/gateways';
import { BOT_SESSION_REPOSITORY } from './domain/repositories';
import { BOT_SESSION_LOCK } from './domain/gateways/bot-session-lock.gateway';
import { RedisBotSessionCacheGateway } from './infra/cache/redis-bot-session-cache.gateway';
import { RedisBotSessionLockGateway } from './infra/cache/redis-bot-session-lock.gateway';
import { BotCatalogReaderPrismaGateway } from './infra/persistence/prisma/bot-catalog-reader.prisma.gateway';
import { BotSessionPrismaRepository } from './infra/persistence/prisma/bot-session.prisma.repository';
import { BotInboundWorker } from './infra/queues/bot-inbound.worker';
import { BotAdminController } from './presentation/http/controllers/bot-admin.controller';

@Module({
  imports: [MessagingModule, CustomersModule, SchedulingModule],
  controllers: [BotAdminController],
  providers: [
    {
      provide: BOT_SESSION_REPOSITORY,
      useClass: BotSessionPrismaRepository,
    },
    {
      provide: BOT_SESSION_CACHE,
      useClass: RedisBotSessionCacheGateway,
    },
    {
      provide: BOT_CATALOG_READER,
      useClass: BotCatalogReaderPrismaGateway,
    },
    ProcessBotInboundMessageUseCase,
    PrepareBotBookingUseCase,
    { provide: BOT_SESSION_LOCK, useClass: RedisBotSessionLockGateway },
    ListBotHandoffsUseCase,
    ResolveBotHandoffUseCase,
    BotInboundWorker,
  ],
})
export class BotModule {}
