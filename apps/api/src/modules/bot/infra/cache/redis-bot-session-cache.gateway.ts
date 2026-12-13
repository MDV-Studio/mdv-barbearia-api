import { Injectable } from '@nestjs/common';
import { LogLevel } from '../../../../shared/domain/enums';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import { BotSession, type BotSessionProps } from '../../domain/entities';
import type { BotSessionCacheGateway } from '../../domain/gateways';

@Injectable()
export class RedisBotSessionCacheGateway implements BotSessionCacheGateway {
  constructor(
    private readonly redisService: RedisService,
    private readonly logger: StructuredLoggerService,
  ) {}

  async get(tenantId: string, phoneE164: string): Promise<BotSession | null> {
    const key = this.buildKey(tenantId, phoneE164);

    try {
      const raw = await this.redisService.client.get(key);
      if (!raw) {
        return null;
      }

      const parsed = JSON.parse(raw) as Omit<
        BotSessionProps,
        'handoffRequestedAt' | 'lastInteractionAt' | 'expiresAt'
      > & {
        handoffRequestedAt: string | null;
        lastInteractionAt: string;
        expiresAt: string;
      };

      return new BotSession({
        ...parsed,
        handoffRequestedAt: parsed.handoffRequestedAt
          ? new Date(parsed.handoffRequestedAt)
          : null,
        lastInteractionAt: new Date(parsed.lastInteractionAt),
        expiresAt: new Date(parsed.expiresAt),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Falha ao ler sessão do bot no Redis (${key}): ${message}`,
        RedisBotSessionCacheGateway.name,
      );
      return null;
    }
  }

  async set(session: BotSession, ttlSeconds: number): Promise<void> {
    const key = this.buildKey(session.tenantId, session.phoneE164);

    try {
      await this.redisService.client.set(
        key,
        JSON.stringify(session),
        'EX',
        Math.max(60, ttlSeconds),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Falha ao salvar sessão do bot no Redis (${key}): ${message}`,
        RedisBotSessionCacheGateway.name,
      );
    }
  }

  async delete(tenantId: string, phoneE164: string): Promise<void> {
    const key = this.buildKey(tenantId, phoneE164);
    try {
      await this.redisService.client.del(key);
    } catch {
      return;
    }
  }

  private buildKey(tenantId: string, phoneE164: string): string {
    return `bot:session:${tenantId}:${phoneE164}`;
  }
}
