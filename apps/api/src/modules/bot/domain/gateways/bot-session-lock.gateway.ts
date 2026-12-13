export const BOT_SESSION_LOCK = Symbol('BOT_SESSION_LOCK');

export interface BotSessionLock {
  acquire(tenantId: string, phoneE164: string): Promise<(() => Promise<void>) | null>;
}
