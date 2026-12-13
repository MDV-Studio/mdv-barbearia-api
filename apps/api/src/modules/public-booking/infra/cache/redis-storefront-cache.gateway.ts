import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../../shared/infra/redis/redis.service';
import type { StorefrontCache } from '../../domain/gateways/storefront-cache.gateway';
import type { Storefront } from '../../domain/interfaces/storefront.interface';
import { storefrontDataSchema } from '../../application/dto/storefront-data.schema';

@Injectable()
export class RedisStorefrontCacheGateway implements StorefrontCache {
  constructor(private readonly redis: RedisService) {}

  async get(tenantId: string): Promise<Storefront | null> {
    try {
      const data = await this.redis.client.get(`storefront:${tenantId}`);
      return data ? storefrontDataSchema.parse(JSON.parse(data)) : null;
    } catch {
      return null;
    }
  }

  async set(tenantId: string, storefront: Storefront) {
    try {
      await this.redis.client.set(`storefront:${tenantId}`, JSON.stringify(storefront), 'EX', 60);
    } catch {
      return;
    }
  }
}
