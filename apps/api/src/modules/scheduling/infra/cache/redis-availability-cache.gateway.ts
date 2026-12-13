import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { availabilityRevisionKey } from '../../../../shared/infra/redis/availability-revision-key';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { AvailabilityCache } from '../../domain/gateways/availability-cache.gateway';
import type { AvailabilityDay } from '../../domain/interfaces/availability-day.interface';

const DAY_CACHE_TTL_SECONDS = 120;
const workingHoursSchema = z.object({
  startTime: z.string(),
  endTime: z.string(),
  breakStart: z.string().nullable(),
  breakEnd: z.string().nullable(),
});
const cacheSchema = z.object({
  revision: z.string(),
  timezone: z.string(),
  day: z.object({
    workingHours: workingHoursSchema.nullable(),
    blocked: z.array(z.object({ startsAt: z.string().datetime(), endsAt: z.string().datetime() })),
  }),
});

@Injectable()
export class RedisAvailabilityCacheGateway implements AvailabilityCache {
  constructor(private readonly redis: RedisService) {}

  async get(tenantId: string, professionalId: string, date: string, timezone: string) {
    try {
      const [value, currentRevision] = await this.redis.client.mget(
        this.key(tenantId, professionalId, date), availabilityRevisionKey(tenantId, professionalId),
      );
      const revision = currentRevision ?? '0';
      const cached = value ? cacheSchema.safeParse(JSON.parse(value)) : null;
      const day = cached?.success && cached.data.revision === revision && cached.data.timezone === timezone
        ? cached.data.day : null;
      return { day, revision };
    } catch {
      return { day: null, revision: null };
    }
  }

  async set(tenantId: string, professionalId: string, date: string, timezone: string, revision: string, day: AvailabilityDay) {
    try {
      await this.redis.client.set(
        this.key(tenantId, professionalId, date),
        JSON.stringify({ day, revision, timezone }),
        'EX',
        DAY_CACHE_TTL_SECONDS,
      );
    } catch {
      return;
    }
  }

  async invalidate(tenantId: string, professionalId: string, date: string) {
    try {
      const revisionKey = availabilityRevisionKey(tenantId, professionalId);
      await this.redis.client.multi().incr(revisionKey).expire(revisionKey, 86_400)
        .del(this.key(tenantId, professionalId, date)).exec();
    } catch {
      return;
    }
  }

  private key(tenantId: string, professionalId: string, date: string): string {
    return `availability:${tenantId}:${professionalId}:${date}`;
  }
}
