import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { WebhookEventRepository } from '../../../domain/repositories';

@Injectable()
export class WebhookEventPrismaRepository implements WebhookEventRepository {
  constructor(private readonly prisma: PrismaService) {}

  async tryRegister(
    provider: string,
    eventId: string,
    payload: unknown,
  ): Promise<boolean> {
    const result = await this.prisma.client.webhookEvent.createMany({
      data: [
        {
          provider,
          eventId,
          payload: payload as Prisma.InputJsonValue,
          status: 'received',
        },
      ],
      skipDuplicates: true,
    });

    if (result.count > 0) {
      return true;
    }
    const event = await this.prisma.client.webhookEvent.findUnique({
      where: { provider_eventId: { provider, eventId } },
      select: { status: true },
    });
    return event?.status === 'received';
  }

  async markProcessed(provider: string, eventId: string): Promise<void> {
    await this.prisma.client.webhookEvent.update({
      where: {
        provider_eventId: {
          provider,
          eventId,
        },
      },
      data: {
        status: 'processed',
        processedAt: new Date(),
      },
    });
  }
}
