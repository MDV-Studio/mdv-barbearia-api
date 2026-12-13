import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { BotSessionLock } from '../../domain/gateways/bot-session-lock.gateway';

const RELEASE = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0";

@Injectable()
export class RedisBotSessionLockGateway implements BotSessionLock {
  constructor(private readonly redis: RedisService) {}

  async acquire(tenantId: string, phoneE164: string) {
    const key = `bot-session-lock:${tenantId}:${phoneE164}`;
    const owner = randomUUID();
    if (!await this.redis.client.set(key, owner, 'EX', 60, 'NX')) {
      return null;
    }
    return async () => {
      try {
        await this.redis.client.eval(RELEASE, 1, key, owner);
      } catch {
        return;
      }
    };
  }
}
