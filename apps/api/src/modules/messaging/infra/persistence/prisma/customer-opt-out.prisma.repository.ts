import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { CustomerOptOutRepository } from '../../../domain/repositories';

@Injectable()
export class CustomerOptOutPrismaRepository
  implements CustomerOptOutRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async isOptedIn(tenantId: string, phoneE164: string): Promise<boolean> {
    const customer = await this.prisma.client.customer.findUnique({
      where: {
        tenantId_phoneE164: {
          tenantId,
          phoneE164,
        },
      },
      select: { whatsappOptIn: true },
    });

    return customer?.whatsappOptIn ?? false;
  }

  async markOptedOut(tenantId: string, phoneE164: string): Promise<void> {
    await this.prisma.client.customer.updateMany({
      where: {
        tenantId,
        phoneE164,
      },
      data: {
        whatsappOptIn: false,
        optOutAt: new Date(),
      },
    });
  }
}
