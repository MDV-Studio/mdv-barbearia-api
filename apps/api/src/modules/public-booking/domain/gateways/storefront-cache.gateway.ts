import type { Storefront } from '../interfaces/storefront.interface';

export const STOREFRONT_CACHE = Symbol('STOREFRONT_CACHE');

export interface StorefrontCache {
  get(tenantId: string): Promise<Storefront | null>;
  set(tenantId: string, storefront: Storefront): Promise<void>;
}
