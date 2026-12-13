import { Injectable } from '@nestjs/common';
import {
  MessageDeliveryStatus as PrismaDeliveryStatus,
  MessageDirection as PrismaDirection,
  MessageTemplateStatus as PrismaTemplateStatus,
  MessageType as PrismaMessageType,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { MessageDeliveryStatus } from '../../../domain/enums';
import type {
  CreateMessageLogInput,
  MessageLogRepository,
} from '../../../domain/repositories';

@Injectable()
export class MessageLogPrismaRepository implements MessageLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: CreateMessageLogInput): Promise<void> {
    await this.prisma.client.messageLog.upsert({
      where: { idempotencyKey: input.idempotencyKey },
      create: {
        tenantId: input.tenantId,
        customerId: input.customerId ?? null,
        appointmentId: input.appointmentId ?? null,
        direction: input.direction as PrismaDirection,
        messageType: input.messageType as PrismaMessageType,
        templateName: input.templateName ?? null,
        phoneE164: input.phoneE164,
        waMessageId: input.waMessageId ?? null,
        status: input.status as PrismaDeliveryStatus,
        errorCode: input.errorCode ?? null,
        idempotencyKey: input.idempotencyKey,
      },
      update: {
        waMessageId: input.waMessageId ?? undefined,
        status: input.status as PrismaDeliveryStatus,
        errorCode: input.errorCode ?? undefined,
      },
    });
  }

  async updateDeliveryStatus(
    waMessageId: string,
    status: MessageDeliveryStatus,
    errorCode?: string | null,
  ): Promise<void> {
    await this.prisma.client.messageLog.updateMany({
      where: { waMessageId },
      data: {
        status: status as PrismaDeliveryStatus,
        errorCode: errorCode ?? null,
      },
    });
  }

  countRecentFailures(tenantId: string, since: Date): Promise<number> {
    return this.prisma.client.messageLog.count({
      where: {
        tenantId,
        status: PrismaDeliveryStatus.failed,
        createdAt: { gte: since },
      },
    });
  }

  countApprovedTemplates(tenantId: string): Promise<number> {
    return this.prisma.client.messageTemplate.count({
      where: {
        tenantId,
        status: PrismaTemplateStatus.approved,
      },
    });
  }
}
