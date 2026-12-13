import type { BotTenantCatalogSnapshot } from '../interfaces';

export const BOT_CATALOG_READER = Symbol('BOT_CATALOG_READER');

export interface BotCatalogReaderGateway {
  loadTenantCatalog(tenantId: string): Promise<BotTenantCatalogSnapshot | null>;
}
