import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { PrismaService } from '../../../../shared/infra/prisma/prisma.service';

export const BILLING_TENANT_READER = Symbol('BILLING_TENANT_READER');

export interface BillingTenantSnapshot {
  readonly id: string;
  readonly name: string;
  readonly status: 'trial' | 'active' | 'suspended';
  readonly trialEndsAt: Date | null;
}

export interface BillingTenantReader {
  findTenantById(tenantId: string): Promise<BillingTenantSnapshot | null>;
}

@Injectable()
export class BillingTenantPrismaReader implements BillingTenantReader {
  constructor(private readonly prisma: PrismaService) {}

  async findTenantById(
    tenantId: string,
  ): Promise<BillingTenantSnapshot | null> {
    const row = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        status: true,
        trialEndsAt: true,
      },
    });
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      trialEndsAt: row.trialEndsAt,
    };
  }
}

export interface BillingSubscriptionView {
  readonly tenantId: string;
  readonly tenantName: string;
  readonly planName: string;
  readonly status: 'trial' | 'active' | 'suspended';
  readonly trialEndsAt: string | null;
  readonly trialDaysRemaining: number | null;
  readonly isTrialExpired: boolean;
}

@Injectable()
export class GetBillingSubscriptionUseCase {
  constructor(
    @Inject(BILLING_TENANT_READER)
    private readonly tenantReader: BillingTenantReader,
  ) {}

  async execute(
    tenantId: string,
    now: Date = new Date(),
  ): Promise<BillingSubscriptionView> {
    const tenant = await this.tenantReader.findTenantById(tenantId);
    if (!tenant) {
      throw new ResourceNotFoundError('Barbearia não encontrada.');
    }

    let trialDaysRemaining: number | null = null;
    let isTrialExpired = false;

    if (tenant.status === 'trial' && tenant.trialEndsAt) {
      const diffMs = tenant.trialEndsAt.getTime() - now.getTime();
      if (diffMs <= 0) {
        trialDaysRemaining = 0;
        isTrialExpired = true;
      } else {
        trialDaysRemaining = Math.ceil(diffMs / 86_400_000);
      }
    }

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      planName: tenant.status === 'trial' ? 'Teste Grátis' : 'Profissional',
      status: tenant.status,
      trialEndsAt: tenant.trialEndsAt ? tenant.trialEndsAt.toISOString() : null,
      trialDaysRemaining,
      isTrialExpired,
    };
  }
}
