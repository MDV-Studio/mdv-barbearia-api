import type { BotSession } from '../entities';

export const BOT_SESSION_CACHE = Symbol('BOT_SESSION_CACHE');

export interface BotSessionCacheGateway {
  get(tenantId: string, phoneE164: string): Promise<BotSession | null>;
  set(session: BotSession, ttlSeconds: number): Promise<void>;
  delete(tenantId: string, phoneE164: string): Promise<void>;
}
