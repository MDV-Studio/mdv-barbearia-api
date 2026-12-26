import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  AppointmentStatus,
  CashMovementType,
  FeeSource,
  PaymentChannel,
  PaymentStatus,
  ReconciliationStatus,
  UserRole,
} from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CommandValidationError,
  ForbiddenError,
  ResourceNotFoundError,
} from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import {
  CASH_SESSION_REPOSITORY,
  type CashSessionRepository,
} from '../../../cash-register/domain/repositories';
import {
  EXTERNAL_BANK_ACCOUNT_REPOSITORY,
  POS_TERMINAL_REPOSITORY,
  type ExternalBankAccountRepository,
  type PosTerminalRepository,
} from '../../../pos/domain/repositories';
import { resolvePosFee } from '../../../pos/domain/services';
import type {
  PaymentRecord,
  PendingReconciliationItem,
} from '../../domain/entities';
import {
  InvalidPspWebhookSignatureError,
  PaymentAmountExceedsBalanceError,
  PaymentCashTenderedInsufficientError,
  PaymentIdempotencyConflictError,
  PaymentNotPendingReviewError,
  PaymentNotRefundableError,
} from '../../domain/errors';
import {
  PAYMENTS_REPOSITORY,
  type PaymentsRepository,
} from '../../domain/repositories';
import {
  recomputeAppointmentFinancialState,
  type RecomputedFinancialState,
} from '../../domain/services';
import {
  pspWebhookEventSchema,
  type ApproveReconciliationCommand,
  type FlagReconciliationCommand,
  type RecordManualPaymentCommand,
  type RefundPaymentCommand,
} from '../commands';

export interface PaymentMutationResult {
  readonly payment: PaymentRecord;
  readonly financial: RecomputedFinancialState;
}

@Injectable()
export class RecordManualPaymentUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    actor: AuthenticatedUser,
    appointmentId: string,
    idempotencyKey: string,
    command: RecordManualPaymentCommand,
  ): Promise<PaymentMutationResult> {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new CommandValidationError([
        {
          path: 'Idempotency-Key',
          message: 'Cabeçalho Idempotency-Key é obrigatório.',
          code: 'custom',
        },
      ]);
    }

    return this.unitOfWork.runInTenantTransaction(actor.tenantId, async () => {
      const ctx = await this.paymentsRepository.findAppointmentContext(
        actor.tenantId,
        appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }
      if (
        actor.role === UserRole.PROFESSIONAL &&
        actor.professionalId !== ctx.professionalId
      ) {
        throw new ForbiddenError(
          'Profissional só pode registrar pagamento em seus próprios atendimentos.',
        );
      }

      const existingByKey = await this.paymentsRepository.findByIdempotencyKey(
        actor.tenantId,
        idempotencyKey,
      );
      if (existingByKey) {
        if (
          existingByKey.appointmentId !== appointmentId ||
          existingByKey.grossCents !== command.props.grossCents ||
          existingByKey.channel !== command.props.channel ||
          existingByKey.method !== command.props.method
        ) {
          throw new PaymentIdempotencyConflictError();
        }
        return {
          payment: existingByKey,
          financial: recomputeAppointmentFinancialState(
            ctx.totalNetCents,
            ctx.payments,
          ),
        };
      }

      const currentFinancial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        ctx.payments,
      );
      if (command.props.grossCents > currentFinancial.remainingCents) {
        throw new PaymentAmountExceedsBalanceError(
          currentFinancial.remainingCents,
        );
      }

      let pspFeeCents = 0;
      let feeSource: FeeSource = FeeSource.NONE;
      let netCents = command.props.grossCents;
      let cashTenderedCents: number | null = null;
      let cashChangeCents: number | null = null;

      if (command.props.channel === PaymentChannel.POS_MANUAL) {
        const terminal = await this.posTerminalRepository.findById(
          actor.tenantId,
          command.props.posTerminalId!,
        );
        if (!terminal || !terminal.active) {
          throw new ResourceNotFoundError('Maquineta ativa não encontrada.');
        }
        const feeResult = resolvePosFee({
          grossCents: command.props.grossCents,
          method: command.props.method,
          installments: command.props.installments,
          rules: terminal.feeRules,
        });
        pspFeeCents = feeResult.feeCents;
        feeSource = feeResult.feeSource;
        netCents = feeResult.netCents;
      }

      if (command.props.channel === PaymentChannel.MANUAL_DIRECT_PIX) {
        const account = await this.externalBankAccountRepository.findById(
          actor.tenantId,
          command.props.externalAccountId!,
        );
        if (!account || !account.active) {
          throw new ResourceNotFoundError(
            'Conta externa ativa para Pix avulso não encontrada.',
          );
        }
      }

      if (command.props.channel === PaymentChannel.CASH_REGISTER) {
        cashTenderedCents =
          command.props.cashTenderedCents ?? command.props.grossCents;
        if (cashTenderedCents < command.props.grossCents) {
          throw new PaymentCashTenderedInsufficientError();
        }
        cashChangeCents = cashTenderedCents - command.props.grossCents;
      }

      const openSession = await this.cashSessionRepository.findCurrentOpen(
        actor.tenantId,
      );

      const reconciliationStatus =
        command.props.channel === PaymentChannel.MANUAL_DIRECT_PIX &&
        actor.role !== UserRole.OWNER
          ? ReconciliationStatus.PENDING_REVIEW
          : ReconciliationStatus.RECONCILED;

      const created = await this.paymentsRepository.createPayment({
        tenantId: actor.tenantId,
        appointmentId,
        method: command.props.method,
        channel: command.props.channel,
        status: PaymentStatus.PAID,
        reconciliationStatus,
        installments: command.props.installments,
        grossCents: command.props.grossCents,
        pspFeeCents,
        feeSource,
        platformFeeCents: 0,
        netCents,
        cashTenderedCents,
        cashChangeCents,
        posTerminalId: command.props.posTerminalId,
        externalAccountId: command.props.externalAccountId,
        cashSessionId: openSession?.id ?? null,
        recordedByUserId: actor.userId,
        nsuAuthCode: command.props.nsuAuthCode,
        receiptUrl: command.props.receiptUrl,
        provider: null,
        providerPaymentId: null,
        idempotencyKey,
        paidAt: new Date(),
      });

      const nextFinancial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        [...ctx.payments, created],
      );

      await this.paymentsRepository.updateAppointmentFinancialState(
        actor.tenantId,
        appointmentId,
        {
          paidTotalCents: nextFinancial.paidTotalCents,
          financialStatus: nextFinancial.financialStatus,
        },
      );

      await this.auditLogger.record({
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'PAYMENT_RECORDED_MANUAL',
        entity: 'payments',
        entityId: created.id,
        after: {
          appointmentId,
          channel: created.channel,
          method: created.method,
          grossCents: created.grossCents,
          pspFeeCents: created.pspFeeCents,
          feeSource: created.feeSource,
          netCents: created.netCents,
          reconciliationStatus: created.reconciliationStatus,
          cashChangeCents: created.cashChangeCents,
          financialStatus: nextFinancial.financialStatus,
        },
      });

      return { payment: created, financial: nextFinancial };
    });
  }
}

@Injectable()
export class ListPendingReconciliationUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
  ) {}

  execute(tenantId: string): Promise<PendingReconciliationItem[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.paymentsRepository.listPendingReconciliation(tenantId),
    );
  }
}

@Injectable()
export class ApproveReconciliationUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    paymentId: string,
    actorUserId: string,
    command: ApproveReconciliationCommand,
  ): Promise<PaymentMutationResult> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.paymentsRepository.findById(
        tenantId,
        paymentId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Pagamento não encontrado.');
      }
      if (
        existing.reconciliationStatus !== ReconciliationStatus.PENDING_REVIEW
      ) {
        throw new PaymentNotPendingReviewError();
      }

      const updated = await this.paymentsRepository.updatePaymentReconciliation(
        tenantId,
        paymentId,
        {
          reconciliationStatus: ReconciliationStatus.RECONCILED,
          reconciledByUserId: actorUserId,
          reconciledAt: new Date(),
          reconciliationNotes: command.props.notes,
        },
      );

      const ctx = await this.paymentsRepository.findAppointmentContext(
        tenantId,
        existing.appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }

      const nextPayments = ctx.payments.map((p) =>
        p.id === updated.id ? updated : p,
      );
      const financial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        nextPayments,
      );

      await this.paymentsRepository.updateAppointmentFinancialState(
        tenantId,
        ctx.id,
        {
          paidTotalCents: financial.paidTotalCents,
          financialStatus: financial.financialStatus,
        },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'PAYMENT_RECONCILIATION_APPROVED',
        entity: 'payments',
        entityId: updated.id,
        before: { reconciliationStatus: existing.reconciliationStatus },
        after: {
          reconciliationStatus: updated.reconciliationStatus,
          notes: updated.reconciliationNotes,
          financialStatus: financial.financialStatus,
        },
      });

      return { payment: updated, financial };
    });
  }
}

@Injectable()
export class FlagReconciliationUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    paymentId: string,
    actorUserId: string,
    command: FlagReconciliationCommand,
  ): Promise<PaymentMutationResult> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.paymentsRepository.findById(
        tenantId,
        paymentId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Pagamento não encontrado.');
      }
      if (
        existing.reconciliationStatus !== ReconciliationStatus.PENDING_REVIEW
      ) {
        throw new PaymentNotPendingReviewError();
      }

      const updated = await this.paymentsRepository.updatePaymentReconciliation(
        tenantId,
        paymentId,
        {
          reconciliationStatus: ReconciliationStatus.DIVERGENT,
          reconciledByUserId: actorUserId,
          reconciledAt: new Date(),
          reconciliationNotes: command.props.notes,
        },
      );

      const ctx = await this.paymentsRepository.findAppointmentContext(
        tenantId,
        existing.appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }

      const nextPayments = ctx.payments.map((p) =>
        p.id === updated.id ? updated : p,
      );
      const financial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        nextPayments,
      );

      await this.paymentsRepository.updateAppointmentFinancialState(
        tenantId,
        ctx.id,
        {
          paidTotalCents: financial.paidTotalCents,
          financialStatus: financial.financialStatus,
        },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'PAYMENT_RECONCILIATION_FLAGGED',
        entity: 'payments',
        entityId: updated.id,
        before: { reconciliationStatus: existing.reconciliationStatus },
        after: {
          reconciliationStatus: updated.reconciliationStatus,
          notes: updated.reconciliationNotes,
          financialStatus: financial.financialStatus,
        },
      });

      return { payment: updated, financial };
    });
  }
}

@Injectable()
export class RefundPaymentUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    paymentId: string,
    actorUserId: string,
    command: RefundPaymentCommand,
  ): Promise<PaymentMutationResult> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.paymentsRepository.findById(
        tenantId,
        paymentId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Pagamento não encontrado.');
      }
      if (existing.status !== PaymentStatus.PAID) {
        throw new PaymentNotRefundableError();
      }

      const refunded = await this.paymentsRepository.markPaymentRefunded(
        tenantId,
        paymentId,
        command.props.reason,
      );

      if (existing.channel === PaymentChannel.CASH_REGISTER) {
        const openSession =
          await this.cashSessionRepository.findCurrentOpen(tenantId);
        if (openSession) {
          await this.cashSessionRepository.createMovement({
            tenantId,
            cashSessionId: openSession.id,
            userId: actorUserId,
            type: CashMovementType.CASH_OUT_REFUND,
            amountCents: existing.grossCents,
            reason: `Estorno: ${command.props.reason}`,
            paymentId: existing.id,
          });
        }
      }

      const ctx = await this.paymentsRepository.findAppointmentContext(
        tenantId,
        existing.appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }

      const nextPayments = ctx.payments.map((p) =>
        p.id === refunded.id ? refunded : p,
      );
      const financial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        nextPayments,
      );

      await this.paymentsRepository.updateAppointmentFinancialState(
        tenantId,
        ctx.id,
        {
          paidTotalCents: financial.paidTotalCents,
          financialStatus: financial.financialStatus,
        },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'PAYMENT_REFUNDED',
        entity: 'payments',
        entityId: refunded.id,
        before: { status: existing.status },
        after: {
          status: refunded.status,
          reason: command.props.reason,
          financialStatus: financial.financialStatus,
        },
      });

      return { payment: refunded, financial };
    });
  }
}

@Injectable()
export class HandlePspWebhookUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
    private readonly configService?: ConfigService,
  ) {}

  async execute(input: {
    provider: string;
    rawBody: Buffer;
    signatureHeader: string | undefined;
    body: unknown;
  }): Promise<{ accepted: boolean; duplicate: boolean }> {
    const secret = this.configService?.get<string>('PSP_WEBHOOK_SECRET') ?? '';
    const isLocalSandboxWebhook =
      input.provider === 'mercadopago_sandbox' &&
      (this.configService?.get<string>('NODE_ENV') ?? 'development') !==
        'production';
    if (secret.length > 0 && !isLocalSandboxWebhook) {
      this.verifySignature(input.rawBody, input.signatureHeader, secret);
    }

    const parsed = pspWebhookEventSchema.safeParse(input.body);
    if (!parsed.success) {
      throw new CommandValidationError(
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
      );
    }

    const payload = parsed.data;
    const isNew = await this.paymentsRepository.recordWebhookEventIfNew(
      input.provider,
      payload.eventId,
      payload,
    );
    if (!isNew) {
      return { accepted: true, duplicate: true };
    }

    const payment = await this.paymentsRepository.findByProviderPaymentId(
      input.provider,
      payload.providerPaymentId,
    );
    if (!payment) {
      await this.paymentsRepository.markWebhookEventProcessed(
        input.provider,
        payload.eventId,
      );
      return { accepted: true, duplicate: false };
    }

    await this.unitOfWork.runInTenantTransaction(payment.tenantId, async () => {
      const feeCents = Math.min(payment.grossCents, payload.actualFeeCents);
      const paidPayment =
        await this.paymentsRepository.markPaymentPaidFromWebhook(
          payment.tenantId,
          payment.id,
          {
            pspFeeCents: feeCents,
            feeSource: FeeSource.PROVIDER_ACTUAL,
            netCents: payment.grossCents - feeCents,
            paidAt: payload.paidAt ? new Date(payload.paidAt) : new Date(),
          },
        );

      const ctx = await this.paymentsRepository.findAppointmentContext(
        payment.tenantId,
        payment.appointmentId,
      );
      if (ctx) {
        const nextPayments = ctx.payments.map((p) =>
          p.id === paidPayment.id ? paidPayment : p,
        );
        const financial = recomputeAppointmentFinancialState(
          ctx.totalNetCents,
          nextPayments,
        );
        await this.paymentsRepository.updateAppointmentFinancialState(
          payment.tenantId,
          ctx.id,
          {
            paidTotalCents: financial.paidTotalCents,
            financialStatus: financial.financialStatus,
            status:
              ctx.status === AppointmentStatus.HOLD
                ? AppointmentStatus.CONFIRMED
                : undefined,
          },
        );
      }

      await this.auditLogger.record({
        tenantId: payment.tenantId,
        userId: null,
        action: 'PAYMENT_CONFIRMED_BY_PSP_WEBHOOK',
        entity: 'payments',
        entityId: payment.id,
        after: {
          provider: input.provider,
          eventId: payload.eventId,
          feeCents,
          feeSource: FeeSource.PROVIDER_ACTUAL,
        },
      });
    });

    await this.paymentsRepository.markWebhookEventProcessed(
      input.provider,
      payload.eventId,
    );

    return { accepted: true, duplicate: false };
  }

  private verifySignature(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    secret: string,
  ): void {
    if (!signatureHeader) {
      throw new InvalidPspWebhookSignatureError();
    }
    const provided = signatureHeader.replace(/^sha256=/, '').trim();
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');

    const providedBuf = Buffer.from(provided, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new InvalidPspWebhookSignatureError();
    }
  }
}
