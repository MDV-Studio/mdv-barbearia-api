import type { BotSession } from '../entities';
import type { BotHandoffStatus, BotState } from '../enums';
import type { BotSessionContext } from '../interfaces';

export const BOT_SESSION_REPOSITORY = Symbol('BOT_SESSION_REPOSITORY');

export interface UpsertBotSessionInput {
  tenantId: string;
  phoneE164: string;
  customerId?: string | null;
  state: BotState;
  context: BotSessionContext;
  handoffStatus: BotHandoffStatus;
  handoffRequestedAt?: Date | null;
  expiresAt: Date;
}

export interface BotSessionRepository {
  findByPhone(tenantId: string, phoneE164: string): Promise<BotSession | null>;
  findById(tenantId: string, sessionId: string): Promise<BotSession | null>;
  upsert(input: UpsertBotSessionInput): Promise<BotSession>;
  listPendingHandoffs(tenantId: string): Promise<BotSession[]>;
  resolveHandoff(
    tenantId: string,
    sessionId: string,
    resolvedByUserId: string,
  ): Promise<BotSession>;
}
