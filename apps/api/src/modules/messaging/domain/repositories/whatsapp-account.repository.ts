import type { WhatsappAccount } from '../entities';
import type { WhatsappAccountStatus } from '../enums';

export const WHATSAPP_ACCOUNT_REPOSITORY = Symbol(
  'WHATSAPP_ACCOUNT_REPOSITORY',
);

export interface UpsertWhatsappAccountInput {
  tenantId: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string | null;
  encryptedAccessToken: string;
  status: WhatsappAccountStatus;
  botEnabled: boolean;
  lastHealthCheckAt: Date;
}

export interface WhatsappAccountRepository {
  findByTenantId(tenantId: string): Promise<WhatsappAccount | null>;
  findByPhoneNumberId(phoneNumberId: string): Promise<WhatsappAccount | null>;
  upsert(input: UpsertWhatsappAccountInput): Promise<WhatsappAccount>;
  updateBotEnabled(tenantId: string, botEnabled: boolean): Promise<WhatsappAccount>;
}
