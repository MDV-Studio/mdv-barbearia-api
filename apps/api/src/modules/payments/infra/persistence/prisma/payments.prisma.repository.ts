import type {
  AppointmentFinancialStatus,
  AppointmentStatus,
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type AppointmentFinancialStatus as PrismaAppointmentFinancialStatus,
  type AppointmentStatus as PrismaAppointmentStatus,
  type FeeSource as PrismaFeeSource,
  type Payment as PrismaPayment,
  type PaymentChannel as PrismaPaymentChannel,
  type PaymentMethod as PrismaPaymentMethod,
  type PaymentStatus as PrismaPaymentStatus,
  type ReconciliationStatus as PrismaReconciliationStatus,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type {
  AppointmentPaymentContext,
  PaymentRecord,
  PendingReconciliationItem,
} from '../../../domain/entities';
import type {
  CreatePaymentRecordInput,
  PaymentsRepository,
} from '../../../domain/repositories';

function mapPayment(row: PrismaPayment): PaymentRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    appointmentId: row.appointmentId,
    method: row.method as PaymentMethod,
    channel: row.channel as PaymentChannel,
    status: row.status as PaymentStatus,
    reconciliationStatus: row.reconciliationStatus as ReconciliationStatus,
    installments: row.installments,
    grossCents: row.grossCents,
    pspFeeCents: row.pspFeeCents,
    feeSource: row.feeSource as FeeSource,
    platformFeeCents: row.platformFeeCents,
    netCents: row.netCents,
    cashTenderedCents: row.cashTenderedCents,
    cashChangeCents: row.cashChangeCents,
    posTerminalId: row.posTerminalId,
    externalAccountId: row.externalAccountId,
    cashSessionId: row.cashSessionId,
    recordedByUserId: row.recordedByUserId,
    reconciledByUserId: row.reconciledByUserId,
    reconciledAt: row.reconciledAt,
    reconciliationNotes: row.reconciliationNotes,
    nsuAuthCode: row.nsuAuthCode,
    receiptUrl: row.receiptUrl,
    provider: row.provider,
    providerPaymentId: row.providerPaymentId,
    idempotencyKey: row.idempotencyKey,
    paidAt: row.paidAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class PaymentsPrismaRepository implements PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAppointmentContext(
    tenantId: string,
    appointmentId: string,
  ): Promise<AppointmentPaymentContext | null> {
    const row = await this.prisma.client.appointment.findFirst({
      where: { id: appointmentId, tenantId },
      include: {
        payments: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      tenantId: row.tenantId,
      professionalId: row.professionalId,
      status: row.status as AppointmentStatus,
      financialStatus: row.financialStatus as AppointmentFinancialStatus,
      totalNetCents: row.totalNetCents,
      paidTotalCents: row.paidTotalCents,
      payments: row.payments.map(mapPayment),
    };
  }

  async findById(
    tenantId: string,
    paymentId: string,
  ): Promise<PaymentRecord | null> {
    const row = await this.prisma.client.payment.findFirst({
      where: { id: paymentId, tenantId },
    });
    return row ? mapPayment(row) : null;
  }

  async findByIdempotencyKey(
    tenantId: string,
    idempotencyKey: string,
  ): Promise<PaymentRecord | null> {
    const row = await this.prisma.client.payment.findFirst({
      where: { tenantId, idempotencyKey },
    });
    return row ? mapPayment(row) : null;
  }

  async findByProviderPaymentId(
    provider: string,
    providerPaymentId: string,
  ): Promise<PaymentRecord | null> {
    const row = await this.prisma.client.payment.findFirst({
      where: { provider, providerPaymentId },
    });
    return row ? mapPayment(row) : null;
  }

  async listPendingReconciliation(
    tenantId: string,
  ): Promise<PendingReconciliationItem[]> {
    const rows = await this.prisma.client.payment.findMany({
      where: {
        tenantId,
        reconciliationStatus: 'pending_review',
        status: 'paid',
      },
      include: {
        appointment: {
          select: {
            startsAt: true,
            customer: { select: { name: true } },
          },
        },
        externalAccount: { select: { label: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => ({
      payment: mapPayment(row),
      appointmentStartsAt: row.appointment.startsAt,
      customerName: row.appointment.customer?.name ?? null,
      externalAccountLabel: row.externalAccount?.label ?? null,
    }));
  }

  async createPayment(input: CreatePaymentRecordInput): Promise<PaymentRecord> {
    const created = await this.prisma.client.payment.create({
      data: {
        tenantId: input.tenantId,
        appointmentId: input.appointmentId,
        method: input.method as PrismaPaymentMethod,
        channel: input.channel as PrismaPaymentChannel,
        status: input.status as PrismaPaymentStatus,
        reconciliationStatus:
          input.reconciliationStatus as PrismaReconciliationStatus,
        installments: input.installments,
        grossCents: input.grossCents,
        pspFeeCents: input.pspFeeCents,
        feeSource: input.feeSource as PrismaFeeSource,
        platformFeeCents: input.platformFeeCents,
        netCents: input.netCents,
        cashTenderedCents: input.cashTenderedCents,
        cashChangeCents: input.cashChangeCents,
        posTerminalId: input.posTerminalId,
        externalAccountId: input.externalAccountId,
        cashSessionId: input.cashSessionId,
        recordedByUserId: input.recordedByUserId,
        nsuAuthCode: input.nsuAuthCode,
        receiptUrl: input.receiptUrl,
        provider: input.provider,
        providerPaymentId: input.providerPaymentId,
        idempotencyKey: input.idempotencyKey,
        paidAt: input.paidAt,
      },
    });

    return mapPayment(created);
  }

  async updatePaymentReconciliation(
    tenantId: string,
    paymentId: string,
    input: {
      reconciliationStatus: ReconciliationStatus;
      reconciledByUserId: string;
      reconciledAt: Date;
      reconciliationNotes: string | null;
    },
  ): Promise<PaymentRecord> {
    const updated = await this.prisma.client.payment.update({
      where: { id: paymentId, tenantId },
      data: {
        reconciliationStatus:
          input.reconciliationStatus as PrismaReconciliationStatus,
        reconciledByUserId: input.reconciledByUserId,
        reconciledAt: input.reconciledAt,
        reconciliationNotes: input.reconciliationNotes,
      },
    });

    return mapPayment(updated);
  }

  async updateReconciliationNotes(
    tenantId: string,
    paymentId: string,
    notes: string,
  ): Promise<PaymentRecord> {
    const updated = await this.prisma.client.payment.update({
      where: { id: paymentId, tenantId },
      data: { reconciliationNotes: notes },
    });
    return mapPayment(updated);
  }

  async markPaymentRefunded(
    tenantId: string,
    paymentId: string,
    notes: string | null,
  ): Promise<PaymentRecord> {
    const updated = await this.prisma.client.payment.update({
      where: { id: paymentId, tenantId },
      data: {
        status: 'refunded',
        reconciliationNotes: notes,
      },
    });

    return mapPayment(updated);
  }

  async markPaymentPaidFromWebhook(
    tenantId: string,
    paymentId: string,
    input: {
      pspFeeCents: number;
      feeSource: FeeSource;
      netCents: number;
      paidAt: Date;
    },
  ): Promise<PaymentRecord> {
    const updated = await this.prisma.client.payment.update({
      where: { id: paymentId, tenantId },
      data: {
        status: 'paid',
        reconciliationStatus: 'auto_reconciled',
        pspFeeCents: input.pspFeeCents,
        feeSource: input.feeSource as PrismaFeeSource,
        netCents: input.netCents,
        paidAt: input.paidAt,
      },
    });

    return mapPayment(updated);
  }

  async updateAppointmentFinancialState(
    tenantId: string,
    appointmentId: string,
    input: {
      paidTotalCents: number;
      financialStatus: AppointmentFinancialStatus;
      status?: AppointmentStatus;
    },
  ): Promise<void> {
    await this.prisma.client.appointment.update({
      where: { id: appointmentId, tenantId },
      data: {
        paidTotalCents: input.paidTotalCents,
        financialStatus:
          input.financialStatus as PrismaAppointmentFinancialStatus,
        ...(input.status
          ? { status: input.status as PrismaAppointmentStatus }
          : {}),
      },
    });
  }

  async recordWebhookEventIfNew(
    provider: string,
    eventId: string,
    payload: unknown,
  ): Promise<boolean> {
    try {
      await this.prisma.client.webhookEvent.create({
        data: {
          provider,
          eventId,
          payload: payload as Prisma.InputJsonValue,
          status: 'received',
        },
      });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }
  }

  async markWebhookEventProcessed(
    provider: string,
    eventId: string,
  ): Promise<void> {
    await this.prisma.client.webhookEvent.updateMany({
      where: { provider, eventId },
      data: { status: 'processed', processedAt: new Date() },
    });
  }
}
