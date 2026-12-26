import * as assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  AppointmentFinancialStatus,
  AppointmentStatus,
  CashMovementType,
  CashSessionStatus,
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  PosIntegrationMode,
  ReconciliationStatus,
  UserRole,
} from '@mdv-barbearia-api/shared';
import type { ConfigService } from '@nestjs/config';
import type { CashSessionRepository } from '../../src/modules/cash-register/domain/repositories';
import {
  ApproveReconciliationCommand,
  FlagReconciliationCommand,
  RecordManualPaymentCommand,
  RefundPaymentCommand,
} from '../../src/modules/payments/application/commands';
import {
  ApproveReconciliationUseCase,
  FlagReconciliationUseCase,
  HandlePspWebhookUseCase,
  RecordManualPaymentUseCase,
  RefundPaymentUseCase,
} from '../../src/modules/payments/application/use-cases';
import type {
  AppointmentPaymentContext,
  PaymentRecord,
} from '../../src/modules/payments/domain/entities';
import {
  InvalidPspWebhookSignatureError,
  PaymentAmountExceedsBalanceError,
  PaymentIdempotencyConflictError,
} from '../../src/modules/payments/domain/errors';
import type { PaymentsRepository } from '../../src/modules/payments/domain/repositories';
import type {
  ExternalBankAccountRepository,
  PosTerminalRepository,
} from '../../src/modules/pos/domain/repositories';
import { Permission } from '../../src/shared/domain/enums';
import type {
  AuditLogEntry,
  AuthenticatedUser,
} from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const APPOINTMENT_ID = '22222222-2222-4222-8222-222222222222';
const TERMINAL_ID = '33333333-3333-4333-8333-333333333333';
const EXT_ACCOUNT_ID = '44444444-4444-4444-8444-444444444444';
const CASH_SESSION_ID = '55555555-5555-4555-8555-555555555555';
const PRO_ID = '66666666-6666-4666-8666-666666666666';

const RECEPTION_USER: AuthenticatedUser = {
  userId: '77777777-7777-4777-8777-777777777777',
  tenantId: TENANT_ID,
  role: UserRole.RECEPTION,
  professionalId: null,
  canRegisterPayments: true,
  permissions: [Permission.PAYMENT_REGISTER],
};

const OWNER_USER: AuthenticatedUser = {
  userId: '88888888-8888-4888-8888-888888888888',
  tenantId: TENANT_ID,
  role: UserRole.OWNER,
  professionalId: null,
  canRegisterPayments: true,
  permissions: Object.values(Permission),
};

function createFakeUnitOfWork(): UnitOfWork {
  return {
    runInTransaction: async <T>(work: () => Promise<T>): Promise<T> => work(),
    runInTenantTransaction: async <T>(
      _tenantId: string,
      work: () => Promise<T>,
    ): Promise<T> => work(),
  };
}

describe('Payments Module (SPEC-payments)', () => {
  it('supports mixed payments (POS + Cash + Pix avulso pending_review), idempotency, reconciliation, and cash refund', async () => {
    const audits: AuditLogEntry[] = [];
    const auditLogger: AuditLogger = {
      record: async (entry) => {
        audits.push(entry);
      },
    };

    const payments = new Map<string, PaymentRecord>();
    let paymentSeq = 1;
    let appointmentState: AppointmentPaymentContext = {
      id: APPOINTMENT_ID,
      tenantId: TENANT_ID,
      professionalId: PRO_ID,
      status: AppointmentStatus.IN_PROGRESS,
      financialStatus: AppointmentFinancialStatus.UNPAID,
      totalNetCents: 10000,
      paidTotalCents: 0,
      payments: [],
    };
    const cashOutMovements: Array<{ type: CashMovementType; amountCents: number }> = [];

    const paymentsRepo: PaymentsRepository = {
      findAppointmentContext: async () => ({
        ...appointmentState,
        payments: [...payments.values()],
      }),
      findById: async (_t, id) => payments.get(id) ?? null,
      findByIdempotencyKey: async (_t, key) =>
        [...payments.values()].find((p) => p.idempotencyKey === key) ?? null,
      findByProviderPaymentId: async () => null,
      listPendingReconciliation: async () => [],
      createPayment: async (input) => {
        const record: PaymentRecord = {
          id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${paymentSeq++}`,
          ...input,
          reconciledByUserId: null,
          reconciledAt: null,
          reconciliationNotes: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        payments.set(record.id, record);
        return record;
      },
      updatePaymentReconciliation: async (_t, id, input) => {
        const next = { ...payments.get(id)!, ...input };
        payments.set(id, next);
        return next;
      },
      markPaymentRefunded: async (_t, id, notes) => {
        const next = {
          ...payments.get(id)!,
          status: PaymentStatus.REFUNDED,
          reconciliationNotes: notes,
        };
        payments.set(id, next);
        return next;
      },
      markPaymentPaidFromWebhook: async () => {
        throw new Error('unused');
      },
      updateReconciliationNotes: async (_t, id, notes) => {
        const current = payments.get(id)!;
        const next = { ...current, reconciliationNotes: notes };
        payments.set(id, next);
        return next;
      },
      updateAppointmentFinancialState: async (_t, _id, input) => {
        appointmentState = {
          ...appointmentState,
          paidTotalCents: input.paidTotalCents,
          financialStatus: input.financialStatus,
          status: input.status ?? appointmentState.status,
        };
      },
      recordWebhookEventIfNew: async () => true,
      markWebhookEventProcessed: async () => undefined,
    };

    const posRepo: PosTerminalRepository = {
      findAll: async () => [],
      findById: async () => ({
        id: TERMINAL_ID,
        tenantId: TENANT_ID,
        name: 'Stone Balcão',
        acquirer: 'Stone',
        integrationMode: PosIntegrationMode.MANUAL,
        providerKey: null,
        externalTerminalId: null,
        serialNumber: null,
        active: true,
        feeRules: [
          {
            id: 'r1',
            tenantId: TENANT_ID,
            posTerminalId: TERMINAL_ID,
            method: PaymentMethod.DEBIT_CARD,
            installments: 1,
            feePercent: 2.0,
            fixedFeeCents: 0,
            settlementDays: 1,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      create: async () => {
        throw new Error('unused');
      },
      update: async () => {
        throw new Error('unused');
      },
      replaceFeeRules: async () => [],
    };

    const extRepo: ExternalBankAccountRepository = {
      findAll: async () => [],
      findById: async () => ({
        id: EXT_ACCOUNT_ID,
        tenantId: TENANT_ID,
        label: 'Nubank PJ',
        bankName: 'Nubank',
        pixKeyType: 'cnpj',
        pixKeyMasked: '12.345.***/0001-99',
        pixKeyEncrypted: null,
        beneficiaryName: null,
        beneficiaryCity: null,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      create: async () => {
        throw new Error('unused');
      },
      update: async () => {
        throw new Error('unused');
      },
    };

    const cashRepo: CashSessionRepository = {
      findCurrentOpen: async () => ({
        id: CASH_SESSION_ID,
        tenantId: TENANT_ID,
        openedByUserId: OWNER_USER.userId,
        closedByUserId: null,
        status: CashSessionStatus.OPEN,
        openedAt: new Date(),
        closedAt: null,
        openingFloatCents: 10000,
        expectedCashCents: null,
        countedCashCents: null,
        cashDifferenceCents: null,
        summarySnapshot: null,
        notes: null,
        movements: [],
      }),
      findById: async () => null,
      listSessionPayments: async () => [],
      sumOnlinePrepaidAttended: async () => 0,
      createOpen: async () => {
        throw new Error('unused');
      },
      createMovement: async (input) => {
        cashOutMovements.push({ type: input.type, amountCents: input.amountCents });
        return {
          id: 'm1',
          tenantId: input.tenantId,
          cashSessionId: input.cashSessionId,
          userId: input.userId,
          type: input.type,
          amountCents: input.amountCents,
          reason: input.reason,
          paymentId: input.paymentId ?? null,
          createdAt: new Date(),
        };
      },
      closeSession: async () => {
        throw new Error('unused');
      },
    };

    const uow = createFakeUnitOfWork();
    const recordManual = new RecordManualPaymentUseCase(
      uow,
      paymentsRepo,
      posRepo,
      extRepo,
      cashRepo,
      auditLogger,
    );
    const approveUseCase = new ApproveReconciliationUseCase(
      uow,
      paymentsRepo,
      auditLogger,
    );
    const flagUseCase = new FlagReconciliationUseCase(
      uow,
      paymentsRepo,
      auditLogger,
    );
    const refundUseCase = new RefundPaymentUseCase(
      uow,
      paymentsRepo,
      cashRepo,
      auditLogger,
    );

    const p1 = await recordManual.execute(
      RECEPTION_USER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-aaaaaaaaaaa1',
      new RecordManualPaymentCommand({
        channel: PaymentChannel.POS_MANUAL,
        method: PaymentMethod.DEBIT_CARD,
        grossCents: 4000,
        posTerminalId: TERMINAL_ID,
      }),
    );
    assert.equal(p1.payment.pspFeeCents, 80);
    assert.equal(p1.payment.feeSource, FeeSource.ESTIMATED_PROFILE);
    assert.equal(p1.financial.financialStatus, AppointmentFinancialStatus.PARTIALLY_PAID);
    assert.equal(p1.financial.remainingCents, 6000);

    const replay = await recordManual.execute(
      RECEPTION_USER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-aaaaaaaaaaa1',
      new RecordManualPaymentCommand({
        channel: PaymentChannel.POS_MANUAL,
        method: PaymentMethod.DEBIT_CARD,
        grossCents: 4000,
        posTerminalId: TERMINAL_ID,
      }),
    );
    assert.equal(replay.payment.id, p1.payment.id);

    await assert.rejects(
      () =>
        recordManual.execute(
          RECEPTION_USER,
          APPOINTMENT_ID,
          '11111111-1111-4111-8111-aaaaaaaaaaa1',
          new RecordManualPaymentCommand({
            channel: PaymentChannel.CASH_REGISTER,
            method: PaymentMethod.CASH,
            grossCents: 3000,
          }),
        ),
      PaymentIdempotencyConflictError,
    );

    const p2 = await recordManual.execute(
      RECEPTION_USER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-aaaaaaaaaaa2',
      new RecordManualPaymentCommand({
        channel: PaymentChannel.CASH_REGISTER,
        method: PaymentMethod.CASH,
        grossCents: 3000,
        cashTenderedCents: 5000,
      }),
    );
    assert.equal(p2.payment.cashChangeCents, 2000);
    assert.equal(p2.financial.remainingCents, 3000);

    await assert.rejects(
      () =>
        recordManual.execute(
          RECEPTION_USER,
          APPOINTMENT_ID,
          '11111111-1111-4111-8111-aaaaaaaaaaa3',
          new RecordManualPaymentCommand({
            channel: PaymentChannel.MANUAL_DIRECT_PIX,
            method: PaymentMethod.PIX,
            grossCents: 5000,
            externalAccountId: EXT_ACCOUNT_ID,
          }),
        ),
      PaymentAmountExceedsBalanceError,
    );

    const p3 = await recordManual.execute(
      RECEPTION_USER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-aaaaaaaaaaa4',
      new RecordManualPaymentCommand({
        channel: PaymentChannel.MANUAL_DIRECT_PIX,
        method: PaymentMethod.PIX,
        grossCents: 3000,
        externalAccountId: EXT_ACCOUNT_ID,
      }),
    );
    assert.equal(p3.payment.reconciliationStatus, ReconciliationStatus.PENDING_REVIEW);
    assert.equal(p3.financial.financialStatus, AppointmentFinancialStatus.PENDING_REVIEW);

    const flagged = await flagUseCase.execute(
      TENANT_ID,
      p3.payment.id,
      OWNER_USER.userId,
      new FlagReconciliationCommand({ notes: 'Não caiu no Nubank' }),
    );
    assert.equal(flagged.payment.reconciliationStatus, ReconciliationStatus.DIVERGENT);
    assert.equal(flagged.financial.financialStatus, AppointmentFinancialStatus.PARTIALLY_PAID);
    assert.equal(flagged.financial.remainingCents, 3000);

    const p4 = await recordManual.execute(
      RECEPTION_USER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-aaaaaaaaaaa5',
      new RecordManualPaymentCommand({
        channel: PaymentChannel.MANUAL_DIRECT_PIX,
        method: PaymentMethod.PIX,
        grossCents: 3000,
        externalAccountId: EXT_ACCOUNT_ID,
      }),
    );
    const approved = await approveUseCase.execute(
      TENANT_ID,
      p4.payment.id,
      OWNER_USER.userId,
      new ApproveReconciliationCommand({ notes: 'Confirmado no extrato' }),
    );
    assert.equal(approved.financial.financialStatus, AppointmentFinancialStatus.PAID);

    const refunded = await refundUseCase.execute(
      TENANT_ID,
      p2.payment.id,
      OWNER_USER.userId,
      new RefundPaymentCommand({ reason: 'Devolução solicitada pelo cliente' }),
    );
    assert.equal(refunded.payment.status, PaymentStatus.REFUNDED);
    assert.equal(refunded.financial.financialStatus, AppointmentFinancialStatus.PARTIALLY_REFUNDED);
    assert.equal(cashOutMovements.length, 1);
    assert.equal(cashOutMovements[0]?.type, CashMovementType.CASH_OUT_REFUND);
    assert.equal(cashOutMovements[0]?.amountCents, 3000);
    assert.ok(audits.length >= 6);
  });

  it('validates HMAC signature and deduplicates PSP webhooks', async () => {
    const seen = new Set<string>();
    const secret = 'test-webhook-secret';
    let confirmedAppointmentStatus: AppointmentStatus | undefined;

    const payment: PaymentRecord = {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      tenantId: TENANT_ID,
      appointmentId: APPOINTMENT_ID,
      method: PaymentMethod.PIX,
      channel: PaymentChannel.ONLINE_PSP,
      status: PaymentStatus.PENDING,
      reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
      installments: 1,
      grossCents: 5000,
      pspFeeCents: 0,
      feeSource: FeeSource.NONE,
      platformFeeCents: 0,
      netCents: 5000,
      cashTenderedCents: null,
      cashChangeCents: null,
      posTerminalId: null,
      externalAccountId: null,
      cashSessionId: null,
      recordedByUserId: null,
      reconciledByUserId: null,
      reconciledAt: null,
      reconciliationNotes: null,
      nsuAuthCode: null,
      receiptUrl: null,
      provider: 'asaas',
      providerPaymentId: 'pay_ext_123',
      idempotencyKey: 'idem-online-1',
      paidAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const repo: PaymentsRepository = {
      findAppointmentContext: async () => ({
        id: APPOINTMENT_ID,
        tenantId: TENANT_ID,
        professionalId: PRO_ID,
        status: AppointmentStatus.HOLD,
        financialStatus: AppointmentFinancialStatus.UNPAID,
        totalNetCents: 5000,
        paidTotalCents: 0,
        payments: [payment],
      }),
      findById: async () => payment,
      findByIdempotencyKey: async () => null,
      findByProviderPaymentId: async () => payment,
      listPendingReconciliation: async () => [],
      createPayment: async () => payment,
      updatePaymentReconciliation: async () => payment,
      markPaymentRefunded: async () => payment,
      markPaymentPaidFromWebhook: async (_t, _id, input) => ({
        ...payment,
        status: PaymentStatus.PAID,
        reconciliationStatus: ReconciliationStatus.AUTO_RECONCILED,
        pspFeeCents: input.pspFeeCents,
        feeSource: input.feeSource,
        netCents: input.netCents,
        paidAt: input.paidAt,
      }),
      updateAppointmentFinancialState: async (_t, _id, input) => {
        confirmedAppointmentStatus = input.status;
      },
      recordWebhookEventIfNew: async (provider, eventId) => {
        const key = `${provider}:${eventId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      },
      markWebhookEventProcessed: async () => undefined,
      updateReconciliationNotes: async () => {
        throw new Error('unused');
      },
    };

    const config = {
      get: (k: string) => (k === 'PSP_WEBHOOK_SECRET' ? secret : undefined),
    } as unknown as ConfigService;

    const useCase = new HandlePspWebhookUseCase(
      createFakeUnitOfWork(),
      repo,
      { record: async () => undefined },
      config,
    );

    const payload = {
      eventId: 'evt_001',
      type: 'payment.paid' as const,
      providerPaymentId: 'pay_ext_123',
      actualFeeCents: 99,
    };
    const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
    const validSig = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;

    await assert.rejects(
      () =>
        useCase.execute({
          provider: 'asaas',
          rawBody,
          signatureHeader: 'sha256=invalid',
          body: payload,
        }),
      InvalidPspWebhookSignatureError,
    );

    const first = await useCase.execute({
      provider: 'asaas',
      rawBody,
      signatureHeader: validSig,
      body: payload,
    });
    assert.equal(first.duplicate, false);
    assert.equal(confirmedAppointmentStatus, AppointmentStatus.CONFIRMED);

    const dup = await useCase.execute({
      provider: 'asaas',
      rawBody,
      signatureHeader: validSig,
      body: payload,
    });
    assert.equal(dup.duplicate, true);
  });
});
