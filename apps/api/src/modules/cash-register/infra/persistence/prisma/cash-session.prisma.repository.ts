import {
  AppointmentStatus,
  PaymentChannel,
  PaymentStatus,
  type CashMovementType,
  type CashSessionStatus,
  type PaymentMethod,
  type ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type CashMovement as PrismaCashMovement,
  type CashMovementType as PrismaCashMovementType,
  type CashSession as PrismaCashSession,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type {
  CashMovement,
  CashSession,
  CashSessionPaymentRecord,
  CashSessionSummarySnapshot,
} from '../../../domain/entities';
import { CashSessionAlreadyOpenError } from '../../../domain/errors';
import type {
  CashSessionRepository,
  CloseCashSessionRecordInput,
  CreateCashMovementRecordInput,
  OpenCashSessionRecordInput,
} from '../../../domain/repositories';

type PrismaCashSessionWithMovements = PrismaCashSession & {
  movements: PrismaCashMovement[];
};

function mapMovement(row: PrismaCashMovement): CashMovement {
  return {
    id: row.id,
    tenantId: row.tenantId,
    cashSessionId: row.cashSessionId,
    userId: row.userId,
    type: row.type as CashMovementType,
    amountCents: row.amountCents,
    reason: row.reason,
    paymentId: row.paymentId,
    createdAt: row.createdAt,
  };
}

function mapSession(row: PrismaCashSessionWithMovements): CashSession {
  return {
    id: row.id,
    tenantId: row.tenantId,
    openedByUserId: row.openedByUserId,
    closedByUserId: row.closedByUserId,
    status: row.status as CashSessionStatus,
    openedAt: row.openedAt,
    closedAt: row.closedAt,
    openingFloatCents: row.openingFloatCents,
    expectedCashCents: row.expectedCashCents,
    countedCashCents: row.countedCashCents,
    cashDifferenceCents: row.cashDifferenceCents,
    summarySnapshot:
      row.summarySnapshot !== null
        ? (row.summarySnapshot as unknown as CashSessionSummarySnapshot)
        : null,
    notes: row.notes,
    movements: row.movements.map(mapMovement),
  };
}

@Injectable()
export class CashSessionPrismaRepository implements CashSessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findCurrentOpen(tenantId: string): Promise<CashSession | null> {
    const row = await this.prisma.client.cashSession.findFirst({
      where: { tenantId, status: 'open' },
      include: {
        movements: { orderBy: { createdAt: 'asc' } },
      },
    });

    return row ? mapSession(row) : null;
  }

  async findById(
    tenantId: string,
    sessionId: string,
  ): Promise<CashSession | null> {
    const row = await this.prisma.client.cashSession.findFirst({
      where: { id: sessionId, tenantId },
      include: {
        movements: { orderBy: { createdAt: 'asc' } },
      },
    });

    return row ? mapSession(row) : null;
  }

  async listSessionPayments(
    tenantId: string,
    cashSessionId: string,
  ): Promise<CashSessionPaymentRecord[]> {
    const rows = await this.prisma.client.payment.findMany({
      where: { tenantId, cashSessionId },
      include: {
        posTerminal: { select: { name: true } },
        externalAccount: { select: { label: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      method: row.method as PaymentMethod,
      channel: row.channel as PaymentChannel,
      status: row.status as PaymentStatus,
      reconciliationStatus: row.reconciliationStatus as ReconciliationStatus,
      grossCents: row.grossCents,
      posTerminalId: row.posTerminalId,
      posTerminalName: row.posTerminal?.name ?? null,
      externalAccountId: row.externalAccountId,
      externalAccountLabel: row.externalAccount?.label ?? null,
    }));
  }

  async sumOnlinePrepaidAttended(
    tenantId: string,
    from: Date,
    to: Date,
  ): Promise<number> {
    const aggregate = await this.prisma.client.payment.aggregate({
      where: {
        tenantId,
        channel: PaymentChannel.ONLINE_PSP,
        status: PaymentStatus.PAID,
        appointment: {
          status: AppointmentStatus.COMPLETED,
          startsAt: { gte: from, lte: to },
        },
      },
      _sum: { grossCents: true },
    });

    return aggregate._sum.grossCents ?? 0;
  }

  async createOpen(input: OpenCashSessionRecordInput): Promise<CashSession> {
    try {
      const created = await this.prisma.client.cashSession.create({
        data: {
          tenantId: input.tenantId,
          openedByUserId: input.openedByUserId,
          status: 'open',
          openingFloatCents: input.openingFloatCents,
          notes: input.notes,
        },
        include: { movements: true },
      });

      return mapSession(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new CashSessionAlreadyOpenError();
      }
      throw error;
    }
  }

  async createMovement(
    input: CreateCashMovementRecordInput,
  ): Promise<CashMovement> {
    const created = await this.prisma.client.cashMovement.create({
      data: {
        tenantId: input.tenantId,
        cashSessionId: input.cashSessionId,
        userId: input.userId,
        type: input.type as PrismaCashMovementType,
        amountCents: input.amountCents,
        reason: input.reason,
        paymentId: input.paymentId ?? null,
      },
    });

    return mapMovement(created);
  }

  async closeSession(
    tenantId: string,
    sessionId: string,
    input: CloseCashSessionRecordInput,
  ): Promise<CashSession> {
    const updated = await this.prisma.client.cashSession.update({
      where: { id: sessionId, tenantId },
      data: {
        status: 'closed',
        closedByUserId: input.closedByUserId,
        closedAt: input.closedAt,
        expectedCashCents: input.expectedCashCents,
        countedCashCents: input.countedCashCents,
        cashDifferenceCents: input.cashDifferenceCents,
        summarySnapshot:
          input.summarySnapshot as unknown as Prisma.InputJsonValue,
        notes: input.notes,
      },
      include: {
        movements: { orderBy: { createdAt: 'asc' } },
      },
    });

    return mapSession(updated);
  }
}
