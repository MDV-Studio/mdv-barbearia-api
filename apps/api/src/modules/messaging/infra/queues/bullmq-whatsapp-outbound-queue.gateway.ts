import { createHash } from 'node:crypto';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type {
  WhatsappOutboundJobPayload,
  WhatsappOutboundQueueGateway,
} from '../../domain/gateways';
import {
  BOOKING_REMINDERS_QUEUE_NAME,
  WHATSAPP_OUTBOUND_QUEUE_NAME,
} from './messaging-queue.constants';

@Injectable()
export class BullMqWhatsappOutboundQueueGateway
  implements WhatsappOutboundQueueGateway, OnModuleDestroy
{
  private readonly outboundQueue: Queue;
  private readonly remindersQueue: Queue;

  constructor(private readonly redisService: RedisService) {
    const connection = this.redisService.bullConnectionOptions;
    const defaultJobOptions = {
      attempts: 4,
      backoff: {
        type: 'exponential',
        delay: 4000,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    };

    this.outboundQueue = new Queue(WHATSAPP_OUTBOUND_QUEUE_NAME, {
      connection,
      defaultJobOptions,
    });
    this.remindersQueue = new Queue(BOOKING_REMINDERS_QUEUE_NAME, {
      connection,
      defaultJobOptions,
    });
  }

  async enqueue(
    payload: WhatsappOutboundJobPayload,
  ): Promise<{ jobId: string }> {
    const job = await this.outboundQueue.add('send-whatsapp-message', payload, {
      jobId: createHash('sha256').update(payload.idempotencyKey).digest('hex'),
    });

    return { jobId: String(job.id ?? '') };
  }

  async scheduleBookingReminders(input: {
    tenantId: string;
    appointmentId: string;
    customerId?: string;
    phoneE164: string;
    customerName: string;
    tenantName: string;
    professionalName: string;
    tenantAddress: string;
    manageUrl: string;
    startsAt: Date;
    localDateTimeLabel: string;
    localTimeLabel: string;
  }): Promise<void> {
    const nowMs = Date.now();
    const delay24h = input.startsAt.getTime() - 24 * 60 * 60 * 1000 - nowMs;
    const delay2h = input.startsAt.getTime() - 2 * 60 * 60 * 1000 - nowMs;

    if (delay24h > 0) {
      await this.remindersQueue.add(
        'send-reminder-24h',
        {
          kind: 'template',
          tenantId: input.tenantId,
          appointmentId: input.appointmentId,
          customerId: input.customerId,
          phoneE164: input.phoneE164,
          templateName: 'booking_reminder_24h',
          variables: [
            input.customerName,
            input.localDateTimeLabel,
            input.tenantName,
            input.manageUrl,
          ],
          idempotencyKey: `reminder-24h-${input.appointmentId}`,
        } satisfies WhatsappOutboundJobPayload,
        {
          jobId: `reminder-24h-${input.appointmentId}`,
          delay: delay24h,
        },
      );
    }

    if (delay2h > 0) {
      await this.remindersQueue.add(
        'send-reminder-2h',
        {
          kind: 'template',
          tenantId: input.tenantId,
          appointmentId: input.appointmentId,
          customerId: input.customerId,
          phoneE164: input.phoneE164,
          templateName: 'booking_reminder_2h',
          variables: [
            input.customerName,
            input.localTimeLabel,
            input.professionalName,
            input.tenantAddress,
          ],
          idempotencyKey: `reminder-2h-${input.appointmentId}`,
        } satisfies WhatsappOutboundJobPayload,
        {
          jobId: `reminder-2h-${input.appointmentId}`,
          delay: delay2h,
        },
      );
    }
  }

  async cancelBookingReminders(appointmentId: string): Promise<void> {
    const jobIds = [
      `reminder-24h-${appointmentId}`,
      `reminder-2h-${appointmentId}`,
      `reminder:24h:${appointmentId}`,
      `reminder:2h:${appointmentId}`,
    ];

    for (const jobId of jobIds) {
      const job = await this.remindersQueue.getJob(jobId);
      if (job) {
        await job.remove();
      }
    }
  }

  async rescheduleBookingReminders(appointmentId: string, startsAt: Date, timezone: string): Promise<void> {
    for (const hours of [24, 2]) {
      const id = `reminder-${hours}h-${appointmentId}`;
      const job = await this.remindersQueue.getJob(id) ??
        await this.remindersQueue.getJob(`reminder:${hours}h:${appointmentId}`);
      if (!job || (await job.getState()) !== 'delayed') {
        continue;
      }
      const data = job.data as WhatsappOutboundJobPayload;
      if (data.kind !== 'template') {
        continue;
      }
      const delay = startsAt.getTime() - Date.now() - hours * 3_600_000;
      if (delay <= 0) {
        await job.remove();
        continue;
      }
      const formatted = new Intl.DateTimeFormat('pt-BR', {
        timeZone: timezone, timeStyle: 'short', dateStyle: hours === 24 ? 'short' : undefined,
      }).format(startsAt);
      const variables = data.variables.map((value, index) => index === 1 ? formatted : value);
      await job.updateData({ ...data, variables });
      await job.changeDelay(delay);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([
      this.outboundQueue.close(),
      this.remindersQueue.close(),
    ]);
  }
}
