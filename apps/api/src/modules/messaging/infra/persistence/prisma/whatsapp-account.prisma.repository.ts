import { Inject, Injectable } from '@nestjs/common';
import type { WhatsappAccountStatus as PrismaWhatsappAccountStatus } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../../shared/domain/ports';
import type { WhatsappAccount } from '../../../domain/entities';
import type {
  UpsertWhatsappAccountInput,
  WhatsappAccountRepository,
} from '../../../domain/repositories';
import { WhatsappAccountMapper } from '../mappers/whatsapp-account.mapper';

@Injectable()
export class WhatsappAccountPrismaRepository
  implements WhatsappAccountRepository
{
  constructor(
    private readonly prisma: PrismaService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  async findByTenantId(tenantId: string): Promise<WhatsappAccount | null> {
    const account = await this.prisma.client.whatsappAccount.findUnique({
      where: { tenantId },
    });

    return account ? WhatsappAccountMapper.toDomain(account) : null;
  }

  async findByPhoneNumberId(
    phoneNumberId: string,
  ): Promise<WhatsappAccount | null> {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { whatsappPhoneNumberId: phoneNumberId },
      select: { id: true },
    });
    if (!tenant) {
      return null;
    }

    return this.unitOfWork.runInTenantTransaction(tenant.id, async () => {
      const account = await this.prisma.client.whatsappAccount.findUnique({
        where: { tenantId: tenant.id, phoneNumberId },
      });
      return account ? WhatsappAccountMapper.toDomain(account) : null;
    });
  }

  async upsert(input: UpsertWhatsappAccountInput): Promise<WhatsappAccount> {
    const saved = await this.prisma.client.whatsappAccount.upsert({
      where: { tenantId: input.tenantId },
      create: {
        tenantId: input.tenantId,
        wabaId: input.wabaId,
        phoneNumberId: input.phoneNumberId,
        displayPhoneNumber: input.displayPhoneNumber,
        encryptedAccessToken: input.encryptedAccessToken,
        status: input.status as PrismaWhatsappAccountStatus,
        botEnabled: input.botEnabled,
        lastHealthCheckAt: input.lastHealthCheckAt,
      },
      update: {
        wabaId: input.wabaId,
        phoneNumberId: input.phoneNumberId,
        displayPhoneNumber: input.displayPhoneNumber,
        encryptedAccessToken: input.encryptedAccessToken,
        status: input.status as PrismaWhatsappAccountStatus,
        botEnabled: input.botEnabled,
        lastHealthCheckAt: input.lastHealthCheckAt,
      },
    });

    await this.prisma.client.tenant.update({
      where: { id: input.tenantId },
      data: { whatsappPhoneNumberId: saved.phoneNumberId },
    });
    return WhatsappAccountMapper.toDomain(saved);
  }

  async updateBotEnabled(
    tenantId: string,
    botEnabled: boolean,
  ): Promise<WhatsappAccount> {
    const updated = await this.prisma.client.whatsappAccount.update({
      where: { tenantId },
      data: { botEnabled },
    });
    return WhatsappAccountMapper.toDomain(updated);
  }
}
