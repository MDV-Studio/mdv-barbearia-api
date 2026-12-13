import { Injectable } from '@nestjs/common';
import { LogLevel } from '../../../../shared/domain/enums';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { availabilityRevisionKey } from '../../../../shared/infra/redis/availability-revision-key';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { AvailabilityCacheInvalidator } from '../../domain/gateways';

@Injectable()
export class RedisAvailabilityCacheInvalidatorGateway
  implements AvailabilityCacheInvalidator
{
  constructor(
    private readonly redisService: RedisService,
    private readonly logger: StructuredLoggerService,
  ) {}

  async invalidateProfessional(
    tenantId: string,
    professionalId: string,
  ): Promise<void> {
    const pattern = `availability:${tenantId}:${professionalId}:*`;

    try {
      const revisionKey = availabilityRevisionKey(tenantId, professionalId);
      await this.redisService.client.multi().incr(revisionKey).expire(revisionKey, 86_400).exec();
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.redisService.client.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.redisService.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Falha ao invalidar cache de disponibilidade (${pattern}): ${message}`,
        RedisAvailabilityCacheInvalidatorGateway.name,
      );
    }
  }
}
