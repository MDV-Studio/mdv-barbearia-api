import { Injectable } from '@nestjs/common';
import type {
  PaymentMethod as PrismaPaymentMethod,
  PixKeyType as PrismaPixKeyType,
  PosIntegrationMode as PrismaPosIntegrationMode,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type {
  ExternalBankAccount,
  PosFeeRule,
  PosTerminal,
} from '../../../domain/entities';
import type {
  CreateExternalBankAccountRecordInput,
  CreatePosTerminalRecordInput,
  ExternalBankAccountRepository,
  PosTerminalRepository,
  UpdateExternalBankAccountRecordInput,
  UpdatePosTerminalRecordInput,
  UpsertPosFeeRuleRecordInput,
} from '../../../domain/repositories';
import { PosMapper } from '../mappers/pos.mapper';

@Injectable()
export class PosTerminalPrismaRepository implements PosTerminalRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<PosTerminal[]> {
    const rows = await this.prisma.client.posTerminal.findMany({
      where: {
        tenantId,
        ...(includeInactive ? {} : { active: true }),
      },
      include: {
        feeRules: {
          orderBy: [{ method: 'asc' }, { installments: 'asc' }],
        },
      },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });

    return rows.map((row) => PosMapper.terminalToDomain(row));
  }

  async findById(
    tenantId: string,
    terminalId: string,
  ): Promise<PosTerminal | null> {
    const row = await this.prisma.client.posTerminal.findFirst({
      where: { id: terminalId, tenantId },
      include: {
        feeRules: {
          orderBy: [{ method: 'asc' }, { installments: 'asc' }],
        },
      },
    });

    return row ? PosMapper.terminalToDomain(row) : null;
  }

  async create(input: CreatePosTerminalRecordInput): Promise<PosTerminal> {
    const created = await this.prisma.client.posTerminal.create({
      data: {
        tenantId: input.tenantId,
        name: input.name,
        acquirer: input.acquirer,
        integrationMode: input.integrationMode as PrismaPosIntegrationMode,
        serialNumber: input.serialNumber,
        active: input.active,
      },
      include: {
        feeRules: true,
      },
    });

    return PosMapper.terminalToDomain(created);
  }

  async update(
    tenantId: string,
    terminalId: string,
    input: UpdatePosTerminalRecordInput,
  ): Promise<PosTerminal> {
    const updated = await this.prisma.client.posTerminal.update({
      where: { id: terminalId, tenantId },
      data: {
        name: input.name,
        acquirer: input.acquirer,
        serialNumber: input.serialNumber,
        active: input.active,
      },
      include: {
        feeRules: {
          orderBy: [{ method: 'asc' }, { installments: 'asc' }],
        },
      },
    });

    return PosMapper.terminalToDomain(updated);
  }

  async replaceFeeRules(
    tenantId: string,
    terminalId: string,
    rules: readonly UpsertPosFeeRuleRecordInput[],
  ): Promise<PosFeeRule[]> {
    await this.prisma.client.posFeeRule.deleteMany({
      where: { tenantId, posTerminalId: terminalId },
    });

    if (rules.length > 0) {
      await this.prisma.client.posFeeRule.createMany({
        data: rules.map((rule) => ({
          tenantId,
          posTerminalId: terminalId,
          method: rule.method as PrismaPaymentMethod,
          installments: rule.installments,
          feePercent: rule.feePercent,
          fixedFeeCents: rule.fixedFeeCents,
          settlementDays: rule.settlementDays,
        })),
      });
    }

    const rows = await this.prisma.client.posFeeRule.findMany({
      where: { tenantId, posTerminalId: terminalId },
      orderBy: [{ method: 'asc' }, { installments: 'asc' }],
    });

    return rows.map((row) => PosMapper.feeRuleToDomain(row));
  }
}

@Injectable()
export class ExternalBankAccountPrismaRepository
  implements ExternalBankAccountRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<ExternalBankAccount[]> {
    const rows = await this.prisma.client.externalBankAccount.findMany({
      where: {
        tenantId,
        ...(includeInactive ? {} : { active: true }),
      },
      orderBy: [{ active: 'desc' }, { label: 'asc' }],
    });

    return rows.map((row) => PosMapper.externalAccountToDomain(row));
  }

  async findById(
    tenantId: string,
    accountId: string,
  ): Promise<ExternalBankAccount | null> {
    const row = await this.prisma.client.externalBankAccount.findFirst({
      where: { id: accountId, tenantId },
    });

    return row ? PosMapper.externalAccountToDomain(row) : null;
  }

  async create(
    input: CreateExternalBankAccountRecordInput,
  ): Promise<ExternalBankAccount> {
    const created = await this.prisma.client.externalBankAccount.create({
      data: {
        tenantId: input.tenantId,
        label: input.label,
        bankName: input.bankName,
        pixKeyType: input.pixKeyType as PrismaPixKeyType,
        pixKeyMasked: input.pixKeyMasked,
        pixKeyEncrypted: input.pixKeyEncrypted,
        beneficiaryName: input.beneficiaryName,
        beneficiaryCity: input.beneficiaryCity,
        active: input.active,
      },
    });

    return PosMapper.externalAccountToDomain(created);
  }

  async update(
    tenantId: string,
    accountId: string,
    input: UpdateExternalBankAccountRecordInput,
  ): Promise<ExternalBankAccount> {
    const updated = await this.prisma.client.externalBankAccount.update({
      where: { id: accountId, tenantId },
      data: {
        label: input.label,
        bankName: input.bankName,
        pixKeyType: input.pixKeyType
          ? (input.pixKeyType as PrismaPixKeyType)
          : undefined,
        pixKeyMasked: input.pixKeyMasked,
        pixKeyEncrypted: input.pixKeyEncrypted,
        beneficiaryName: input.beneficiaryName,
        beneficiaryCity: input.beneficiaryCity,
        active: input.active,
      },
    });

    return PosMapper.externalAccountToDomain(updated);
  }
}
