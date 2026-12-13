import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { SlotLock } from '../../domain/gateways/slot-lock.gateway';

const RELEASE_SLOT = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0";

@Injectable()
export class RedisSlotLockGateway implements SlotLock {
  constructor(private readonly redis: RedisService) {}

  async acquire(tenantId: string, professionalId: string, startsAt: string) {
    const key = `slot_lock:${tenantId}:${professionalId}:${startsAt}`;
    const owner = randomUUID();
    const acquired = await this.redis.client.set(key, owner, 'EX', 15, 'NX');
    if (!acquired) {
      return null;
    }
    return async () => {
      try {
        await this.redis.client.eval(RELEASE_SLOT, 1, key, owner);
      } catch {
        return;
      }
    };
  }
}
