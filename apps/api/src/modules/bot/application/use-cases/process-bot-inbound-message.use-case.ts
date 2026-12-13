import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import {
  WHATSAPP_OUTBOUND_QUEUE,
  type WhatsappInboundDispatchInput,
  type WhatsappOutboundQueueGateway,
} from '../../../messaging/domain/gateways';
import { BotHandoffStatus, BotState } from '../../domain/enums';
import { BOT_CATALOG_READER, BOT_SESSION_CACHE, type BotCatalogReaderGateway, type BotSessionCacheGateway } from '../../domain/gateways';
import { BOT_SESSION_LOCK, type BotSessionLock } from '../../domain/gateways/bot-session-lock.gateway';
import type { BotReplyAction } from '../../domain/interfaces';
import { BOT_SESSION_REPOSITORY, type BotSessionRepository } from '../../domain/repositories';
import { runDeterministicBotStateMachine, type BotMachineInput } from '../../domain/services/deterministic-bot-state-machine';
import { PrepareBotBookingUseCase } from './prepare-bot-booking.use-case';

const SESSION_TTL_SECONDS = 1800;

@Injectable()
export class ProcessBotInboundMessageUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(BOT_SESSION_REPOSITORY) private readonly sessionRepository: BotSessionRepository,
    @Inject(BOT_SESSION_CACHE) private readonly sessionCache: BotSessionCacheGateway,
    @Inject(BOT_SESSION_LOCK) private readonly sessionLock: BotSessionLock,
    @Inject(BOT_CATALOG_READER) private readonly catalogReader: BotCatalogReaderGateway,
    @Inject(WHATSAPP_OUTBOUND_QUEUE) private readonly outboundQueue: WhatsappOutboundQueueGateway,
    private readonly prepareBooking: PrepareBotBookingUseCase,
  ) {}

  async execute(input: WhatsappInboundDispatchInput): Promise<void> {
    const { tenantId, fromPhoneE164, waMessageId, receivedAt } = input;
    const release = await this.sessionLock.acquire(tenantId, fromPhoneE164);
    if (!release) {
      throw new Error('A conversa está processando outra mensagem.');
    }

    try {
      const { session, catalog } = await this.unitOfWork.runInTenantTransaction(tenantId, async () => ({
        session: await this.sessionRepository.findByPhone(tenantId, fromPhoneE164),
        catalog: await this.catalogReader.loadTenantCatalog(tenantId),
      }));
      if (!catalog) {
        return;
      }
      const now = new Date();
      const active = session && session.expiresAt > now ? session : null;
      if (session?.context.lastInboundId === waMessageId) {
        if (active) {
          await this.enqueueReplies(input, session.context.lastReplies ?? []);
        }
        return;
      }
      if (session?.context.lastInboundAt && Date.parse(receivedAt) < Date.parse(session.context.lastInboundAt)) {
        return;
      }
      if (active?.handoffStatus === BotHandoffStatus.HUMAN_HANDOFF) {
        return;
      }

      const machine: BotMachineInput = {
        currentState: active?.state ?? BotState.IDLE,
        handoffStatus: active?.handoffStatus ?? BotHandoffStatus.BOT,
        context: active?.context ?? { invalidAttempts: 0 },
        text: input.text,
        interactiveId: input.interactiveId,
        contactName: input.contactName,
        catalog,
        now,
      };
      const booking = await this.prepareBooking.execute(input, machine);
      const transition = runDeterministicBotStateMachine({ ...machine, booking });
      const handoff = transition.handoffStatus === BotHandoffStatus.HUMAN_HANDOFF;
      const expiresAt = new Date(now.getTime() + (handoff ? 4 * 3600 : SESSION_TTL_SECONDS) * 1000);
      const saved = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
        this.sessionRepository.upsert({
          tenantId,
          phoneE164: fromPhoneE164,
          customerId: booking?.confirmed?.customerId ?? session?.customerId ?? null,
          state: transition.nextState,
          context: {
            ...transition.context,
            lastInboundId: waMessageId,
            lastInboundAt: receivedAt,
            lastReplies: transition.replies,
          },
          handoffStatus: transition.handoffStatus,
          handoffRequestedAt: handoff ? now : null,
          expiresAt,
        }),
      );
      await this.sessionCache.set(saved, SESSION_TTL_SECONDS);
      await this.enqueueReplies(input, transition.replies);
    } finally {
      await release();
    }
  }

  private async enqueueReplies(input: WhatsappInboundDispatchInput, replies: BotReplyAction[]) {
    const message = createHash('sha256').update(`${input.tenantId}:${input.waMessageId}`).digest('hex');
    for (const [index, reply] of replies.entries()) {
      await this.outboundQueue.enqueue({
        ...reply,
        tenantId: input.tenantId,
        phoneE164: input.fromPhoneE164,
        idempotencyKey: `bot-reply-${message}-${index}`,
      });
    }
  }
}
