import { Injectable } from '@nestjs/common';
import {
  BotHandoffStatus as PrismaBotHandoffStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { BotSession } from '../../../domain/entities';
import { BotState } from '../../../domain/enums';
import type {
  BotSessionRepository,
  UpsertBotSessionInput,
} from '../../../domain/repositories';
import { BotSessionMapper } from '../mappers/bot-session.mapper';

@Injectable()
export class BotSessionPrismaRepository implements BotSessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByPhone(
    tenantId: string,
    phoneE164: string,
  ): Promise<BotSession | null> {
    const found = await this.prisma.client.botSession.findUnique({
      where: {
        tenantId_phoneE164: {
          tenantId,
          phoneE164,
        },
      },
    });

    return found ? BotSessionMapper.toDomain(found) : null;
  }

  async findById(
    tenantId: string,
    sessionId: string,
  ): Promise<BotSession | null> {
    const found = await this.prisma.client.botSession.findFirst({
      where: {
        id: sessionId,
        tenantId,
      },
    });

    return found ? BotSessionMapper.toDomain(found) : null;
  }

  async upsert(input: UpsertBotSessionInput): Promise<BotSession> {
    const saved = await this.prisma.client.botSession.upsert({
      where: {
        tenantId_phoneE164: {
          tenantId: input.tenantId,
          phoneE164: input.phoneE164,
        },
      },
      create: {
        tenantId: input.tenantId,
        phoneE164: input.phoneE164,
        customerId: input.customerId ?? null,
        state: input.state,
        contextJson: input.context as unknown as Prisma.InputJsonValue,
        handoffStatus: input.handoffStatus as PrismaBotHandoffStatus,
        handoffRequestedAt: input.handoffRequestedAt ?? null,
        lastInteractionAt: new Date(),
        expiresAt: input.expiresAt,
      },
      update: {
        customerId: input.customerId ?? undefined,
        state: input.state,
        contextJson: input.context as unknown as Prisma.InputJsonValue,
        handoffStatus: input.handoffStatus as PrismaBotHandoffStatus,
        handoffRequestedAt: input.handoffRequestedAt ?? null,
        lastInteractionAt: new Date(),
        expiresAt: input.expiresAt,
      },
    });

    return BotSessionMapper.toDomain(saved);
  }

  async listPendingHandoffs(tenantId: string): Promise<BotSession[]> {
    const rows = await this.prisma.client.botSession.findMany({
      where: {
        tenantId,
        handoffStatus: PrismaBotHandoffStatus.human_handoff,
      },
      orderBy: {
        handoffRequestedAt: 'asc',
      },
    });

    return rows.map((row) => BotSessionMapper.toDomain(row));
  }

  async resolveHandoff(
    tenantId: string,
    sessionId: string,
    resolvedByUserId: string,
  ): Promise<BotSession> {
    const updated = await this.prisma.client.botSession.update({
      where: {
        id: sessionId,
        tenantId,
      },
      data: {
        state: BotState.IDLE,
        contextJson: { invalidAttempts: 0 } as Prisma.InputJsonValue,
        handoffStatus: PrismaBotHandoffStatus.bot,
        handoffResolvedByUserId: resolvedByUserId,
        lastInteractionAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    return BotSessionMapper.toDomain(updated);
  }
}
