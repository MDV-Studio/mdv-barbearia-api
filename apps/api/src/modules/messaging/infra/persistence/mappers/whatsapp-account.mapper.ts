import type { WhatsappAccount as PrismaWhatsappAccount } from '@prisma/client';
import { WhatsappAccount } from '../../../domain/entities';
import type { WhatsappAccountStatus } from '../../../domain/enums';

export class WhatsappAccountMapper {
  static toDomain(raw: PrismaWhatsappAccount): WhatsappAccount {
    return new WhatsappAccount({
      id: raw.id,
      tenantId: raw.tenantId,
      wabaId: raw.wabaId,
      phoneNumberId: raw.phoneNumberId,
      displayPhoneNumber: raw.displayPhoneNumber,
      encryptedAccessToken: raw.encryptedAccessToken,
      status: raw.status as WhatsappAccountStatus,
      botEnabled: raw.botEnabled,
      lastHealthCheckAt: raw.lastHealthCheckAt,
      updatedAt: raw.updatedAt,
    });
  }
}
