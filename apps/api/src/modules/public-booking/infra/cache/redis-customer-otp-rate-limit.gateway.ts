import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { CustomerOtpRateLimit } from '../../domain/gateways/customer-otp-rate-limit.gateway';

const requestLimit = `
  local ipCount = redis.call('INCR', KEYS[1])
  if ipCount == 1 then redis.call('EXPIRE', KEYS[1], 600) end
  if ipCount > 10 then return 0 end
  local phoneCount = redis.call('INCR', KEYS[2])
  if phoneCount == 1 then redis.call('EXPIRE', KEYS[2], 600) end
  if phoneCount > 3 then return 0 end
  return 1
`;

@Injectable()
export class RedisCustomerOtpRateLimitGateway implements CustomerOtpRateLimit {
  constructor(private readonly redis: RedisService) {}

  async allowRequest(tenantId: string, phoneE164: string, ip: string) {
    const hash = (input: string) => createHash('sha256').update(input).digest('hex');
    const prefix = `customer-otp:{${tenantId}}`;
    const allowed = await this.redis.client.eval(requestLimit, 2, `${prefix}:ip:${hash(ip)}`, `${prefix}:phone:${hash(phoneE164)}`);
    return allowed === 1;
  }
}
