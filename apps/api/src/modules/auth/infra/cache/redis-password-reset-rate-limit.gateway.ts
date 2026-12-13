import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { PasswordResetRateLimit } from '../../domain/gateways/password-reset-rate-limit.gateway';

const requestLimit = `
  local ipCount = redis.call('INCR', KEYS[1])
  if ipCount == 1 then redis.call('EXPIRE', KEYS[1], 600) end
  if ipCount > 10 then return 0 end
  local accountCount = redis.call('INCR', KEYS[2])
  if accountCount == 1 then redis.call('EXPIRE', KEYS[2], 600) end
  if accountCount > 3 then return 0 end
  return 1
`;

@Injectable()
export class RedisPasswordResetRateLimitGateway implements PasswordResetRateLimit {
  constructor(private readonly redis: RedisService) {}

  async allows(tenantSlug: string, email: string, ip: string) {
    const hash = (value: string) => createHash('sha256').update(value).digest('hex');
    const result = await this.redis.client.eval(
      requestLimit,
      2,
      `password-reset:{request}:ip:${hash(ip)}`,
      `password-reset:{request}:account:${hash(JSON.stringify([tenantSlug, email]))}`,
    );
    return result === 1;
  }
}
